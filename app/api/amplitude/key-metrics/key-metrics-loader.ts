import "server-only";

import type {
  KeyMetricsFunnel,
  KeyMetricsGoal,
  KeyMetricsGoalSide,
  KeyMetricsLabelValue,
  KeyMetricsPeriod,
  KeyMetricsRelease,
  KeyMetricsRetention,
  KeyMetricsSeriesKey,
  KeyMetricsSnapshot,
  KeyMetricsTab,
  KeyMetricsUnit,
} from "../../../admin/types";
import { AmplitudeApiError, requestAmplitude } from "../amplitude-client";
import { KEY_METRICS_RELEASES, type GoalConfig, type RatioGoalConfig, type ReleaseConfig } from "./key-metrics-releases";

// 일·주·월별 사용자 수를 받는 이벤트
const SERIES_EVENTS: Array<[KeyMetricsSeriesKey, string]> = [
  ["active", "_active"],
  ["installs", "[Amplitude] Application Installed"],
  ["map_view", "map_view"],
  ["pose_view", "pose_view"],
  ["archiving_view", "archiving_view"],
  ["booth_select", "booth_select"],
  ["pose_detail_click", "pose_detail_click"],
  ["photo_upload", "photo_upload"],
  ["search_view", "map_search_view"],
  ["search_result", "map_search_result"],
  ["search_pick", "map_search_candidate_select"],
];

const FUNNELS: Record<KeyMetricsTab, Array<[string, string]>> = {
  map: [["map_view", "지도 화면 진입"], ["booth_select", "부스 선택"], ["map_route_click", "길찾기 클릭"]],
  pose: [["pose_view", "포즈 화면 진입"], ["pose_detail_click", "포즈 상세 클릭"], ["pose_bookmark", "포즈 북마크"]],
  archiving: [["archiving_view", "아카이빙 화면 진입"], ["photo_upload", "사진 업로드"], ["album_create", "앨범 만들기"]],
};

// 재사용: 핵심 행동을 한 사람이 N주 뒤 같은 행동을 다시 했는지
const RETENTION: Record<KeyMetricsTab, string> = { map: "booth_select", pose: "pose_detail_click", archiving: "photo_upload" };

const DAY_MS = 86_400_000;
const RELEASE_LOOKBACK_DAYS = 89;
const MIN_WEEK_SAMPLE = 5;

type Segmentation = {
  data: {
    xValues: string[];
    series: number[][];
    seriesLabels?: unknown[];
    seriesCollapsed?: Array<Array<{ value: number }>>;
  };
};
type Funnel = { data: Array<{ cumulativeRaw: number[]; medianTransTimes?: number[] }> };
type Retention = { data: { series: Array<{ combined: Array<{ count: number; outof: number }> }> } };
type AmplitudeEvent = { event_type: string; filters?: unknown[]; group_by?: unknown[] };

export const addDays = (iso: string, days: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
export const mondayOf = (iso: string) => addDays(iso, -((new Date(`${iso}T00:00:00Z`).getUTCDay() + 6) % 7));
const compact = (iso: string) => iso.replaceAll("-", "");
const round1 = (value: number) => Math.round(value * 10) / 10;
const addMonths = (iso: string, months: number) => {
  const date = new Date(`${iso.slice(0, 7)}-01T00:00:00Z`);
  date.setUTCMonth(date.getUTCMonth() + months);
  return date.toISOString().slice(0, 10);
};
const NEXT: Record<KeyMetricsUnit, (iso: string) => string> = {
  day: (iso) => addDays(iso, 1),
  week: (iso) => addDays(iso, 7),
  month: (iso) => addMonths(iso, 1),
};
const minDate = (a: string, b: string) => (a < b ? a : b);
const labelOf = (label: unknown) => String(Array.isArray(label) ? label[label.length - 1] : label);

const call = async <T>(path: string, params: Array<[string, unknown]>, force: boolean): Promise<T> => {
  const search = new URLSearchParams();
  for (const [key, value] of params) search.append(key, typeof value === "string" ? value : JSON.stringify(value));
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await requestAmplitude<T>({ path: `/api/2${path}`, search, force });
    } catch (error) {
      // 한도 초과만 잠깐 기다렸다 다시 시도한다
      if (!(error instanceof AmplitudeApiError) || error.code !== "amplitude_rate_limited" || attempt >= 3) throw error;
      await new Promise((resolve) => setTimeout(resolve, 2_000 * 2 ** attempt));
    }
  }
};

const whereFilters = (where: Record<string, string> = {}) =>
  Object.entries(where).map(([key, value]) => ({ subprop_type: "event", subprop_key: key, subprop_op: "is", subprop_value: [value] }));

const groupTotals = (response: Segmentation): KeyMetricsLabelValue[] => {
  const labels = response.data.seriesLabels ?? [];
  return labels
    .map((label, index) => ({ label: labelOf(label), value: response.data.seriesCollapsed?.[index]?.[0]?.value ?? 0 }))
    .sort((a, b) => b.value - a.value);
};

// 시간별 응답의 xValues는 UTC다. 한국 시간 요일(0=월)×시 평균으로 바꾼다
const toHourly = (responses: Segmentation[]) => {
  const sum = new Map<number, number>();
  const count = new Map<number, number>();
  for (const response of responses) {
    response.data.xValues.forEach((x, index) => {
      const kst = new Date(Date.parse(`${x.slice(0, 19)}Z`) + 9 * 3_600_000);
      const key = ((kst.getUTCDay() + 6) % 7) * 24 + kst.getUTCHours();
      sum.set(key, (sum.get(key) ?? 0) + (response.data.series[0]?.[index] ?? 0));
      count.set(key, (count.get(key) ?? 0) + 1);
    });
  }
  return Array.from({ length: 168 }, (_, key) => ({
    dow: Math.floor(key / 24),
    hour: key % 24,
    avg: count.get(key) ? round1((sum.get(key) ?? 0) / (count.get(key) ?? 1)) : 0,
  }));
};

export async function loadKeyMetrics({ today, force }: { today: string; force: boolean }): Promise<KeyMetricsSnapshot> {
  const segmentation = (event: AmplitudeEvent, metric: "uniques" | "totals", interval: string, start: string, end: string, extra: Array<[string, string]> = []) =>
    call<Segmentation>("/events/segmentation", [["e", event], ["m", metric], ["i", interval], ["start", compact(start)], ["end", compact(end)], ...extra], force);
  const funnel = (events: string[], start: string, end: string, window: string) =>
    call<Funnel>("/funnels", [...events.map((event): [string, unknown] => ["e", { event_type: event }]), ["start", compact(start)], ["end", compact(end)], ["cs", window]], force);

  const last30: [string, string] = [addDays(today, -29), today];
  // 일별 90일, 주별 13주, 월별 6개월 (모두 이번 기간 포함)
  const views: Record<KeyMetricsUnit, { start: string; interval: string }> = {
    day: { start: addDays(today, -89), interval: "1" },
    week: { start: addDays(mondayOf(today), -12 * 7), interval: "7" },
    month: { start: addMonths(today, -5), interval: "30" },
  };

  const series = {} as Record<KeyMetricsUnit, KeyMetricsPeriod[]>;
  for (const unit of ["day", "week", "month"] as const) {
    const { start, interval } = views[unit];
    let periods: string[] = [];
    const byKey = {} as Record<KeyMetricsSeriesKey, number[]>;
    for (const [key, event] of SERIES_EVENTS) {
      const response = await segmentation({ event_type: event }, "uniques", interval, start, today);
      periods = response.data.xValues.map((x) => x.slice(0, 10));
      byKey[key] = response.data.series[0] ?? [];
    }
    series[unit] = periods.map((period, index) => ({
      period,
      partial: NEXT[unit](period) > today,
      values: Object.fromEntries(SERIES_EVENTS.map(([key]) => [key, byKey[key][index] ?? 0])) as Record<KeyMetricsSeriesKey, number>,
    }));
  }

  // 날짜별 검색 결과 있음/없음 (화면에서 주·월로 묶는다)
  const searchByDay = await segmentation(
    { event_type: "map_search_result", group_by: [{ type: "event", value: "result_status" }] }, "totals", "1", views.day.start, today);
  const statusRow = (status: string) => searchByDay.data.series[(searchByDay.data.seriesLabels ?? []).findIndex((label) => labelOf(label) === status)] ?? [];
  const searchDaily = searchByDay.data.xValues.map((x, index) => ({
    period: x.slice(0, 10), matched: statusRow("matched")[index] ?? 0, unmatched: statusRow("unmatched")[index] ?? 0,
  }));

  // 탭별 퍼널 (최근 30일, 하루 안에 이어진 경우)
  const funnels: KeyMetricsFunnel[] = [];
  for (const [tab, steps] of Object.entries(FUNNELS) as Array<[KeyMetricsTab, Array<[string, string]>]>) {
    const raw = (await funnel(steps.map(([event]) => event), last30[0], last30[1], "86400")).data[0]?.cumulativeRaw ?? [];
    funnels.push({ tab, steps: steps.map(([, step], index) => ({ step, users: raw[index] ?? 0, pctFirst: raw[0] ? round1(((raw[index] ?? 0) / raw[0]) * 100) : 0 })) });
  }

  // 재사용: 주별 1~4주 뒤, 월별 1~3개월 뒤. combined[0]은 시작 인원, combined[N+1]은 N기간 뒤
  const retention = { week: [], month: [] } as Record<"week" | "month", KeyMetricsRetention[]>;
  for (const [unit, periods] of [["week", 4], ["month", 3]] as const) {
    for (const [tab, event] of Object.entries(RETENTION) as Array<[KeyMetricsTab, string]>) {
      const combined = (await call<Retention>("/retention", [
        ["se", { event_type: event }], ["re", { event_type: event }], ["rm", "nday"], ["i", views[unit].interval],
        ["start", compact(views[unit].start)], ["end", compact(today)],
      ], force)).data.series[0]?.combined ?? [];
      retention[unit].push({
        tab,
        startUsers: combined[0]?.count ?? 0,
        rows: Array.from({ length: periods }, (_, index) => {
          const cell = combined[index + 2];
          return { n: index + 1, retained: cell?.count ?? 0, pct: cell?.outof ? round1((cell.count / cell.outof) * 100) : 0 };
        }),
      });
    }
  }

  const byProperty = (event: string, property: string, filters: unknown[] = [], limit = "50") =>
    segmentation({ event_type: event, filters, group_by: [{ type: "event", value: property }] }, "totals", "30", last30[0], last30[1], [["limit", limit]]);
  const brands = groupTotals(await byProperty("booth_select", "brand_name")).slice(0, 10);
  const people = groupTotals(await byProperty("pose_detail_click", "people_count")).sort((a, b) => Number(a.label) - Number(b.label));
  const searchStatus = groupTotals(await byProperty("map_search_result", "result_status"));
  const failedQueries = groupTotals(await byProperty("map_search_result", "query", whereFilters({ result_status: "unmatched" }), "100")).slice(0, 10);
  const search30 = {
    matched: searchStatus.find((row) => row.label === "matched")?.value ?? 0,
    unmatched: searchStatus.find((row) => row.label === "unmatched")?.value ?? 0,
  };

  // 요일·시간대: 시간 단위는 한 번에 일주일까지라 4번 나눠 받는다
  const hours: Segmentation[] = [];
  for (const weeksAgo of [4, 3, 2, 1]) {
    hours.push(await segmentation({ event_type: "_active" }, "uniques", "-3600000", addDays(today, -7 * weeksAgo), addDays(today, -7 * weeksAgo + 6)));
  }
  const platforms = groupTotals(await segmentation(
    { event_type: "_active", group_by: [{ type: "user", value: "platform" }] }, "uniques", "30", last30[0], last30[1]));

  // 배포별 목표
  const releases: KeyMetricsRelease[] = [];
  for (const release of KEY_METRICS_RELEASES) {
    if (!release.goals.length || release.date > today || release.date < addDays(today, -RELEASE_LOOKBACK_DAYS)) continue;
    releases.push(await loadRelease(release, today, segmentation, funnel));
  }

  return {
    syncedAt: new Date().toISOString(),
    today,
    last30,
    series,
    funnels,
    retention,
    searchDaily,
    brands,
    people,
    failedQueries,
    search30,
    hourly: toHourly(hours),
    platforms,
    releaseMarkers: KEY_METRICS_RELEASES.map(({ date, name }) => ({ date, name })),
    releases,
  };
}

type SegmentationCall = (event: AmplitudeEvent, metric: "uniques" | "totals", interval: string, start: string, end: string) => Promise<Segmentation>;
type FunnelCall = (events: string[], start: string, end: string, window: string) => Promise<Funnel>;

async function loadRelease(release: ReleaseConfig, today: string, segmentation: SegmentationCall, funnel: FunnelCall): Promise<KeyMetricsRelease> {
  const before: [string, string] = [addDays(release.date, -28), addDays(release.date, -1)];
  const after: [string, string] = [release.date, minDate(addDays(release.date, 27), today)];
  const thisWeek = mondayOf(today);
  const goals: KeyMetricsGoal[] = [];
  for (const goal of release.goals) {
    goals.push(goal.format === "time"
      ? await timeGoal(goal, before, after, thisWeek, funnel)
      : await ratioGoal(goal, before, after, thisWeek, segmentation));
  }
  return { date: release.date, name: release.name, note: release.note, before, after, goals, unmeasured: release.unmeasured ?? [] };
}

const baseGoal = (goal: GoalConfig) => ({ label: goal.label, why: goal.why, format: goal.format, better: goal.better, target: goal.target });

async function ratioGoal(goal: RatioGoalConfig, before: [string, string], after: [string, string], thisWeek: string, segmentation: SegmentationCall): Promise<KeyMetricsGoal> {
  const ratio = (num: number, den: number) => (den ? round1(goal.format === "avg" ? num / den : (num / den) * 100) : null);
  const side = async ([start, end]: [string, string]) => {
    const metricOf = (ref: RatioGoalConfig["num"]) => ((ref.measure ?? goal.measure) === "events" ? "totals" : "uniques");
    const num = (await segmentation({ event_type: goal.num.event, filters: whereFilters(goal.num.where) }, metricOf(goal.num), "7", start, end)).data;
    const den = (await segmentation({ event_type: goal.den.event, filters: whereFilters(goal.den.where) }, metricOf(goal.den), "7", start, end)).data;
    return { num, den };
  };
  const sides = { before: await side(before), after: await side(after) };
  const total = (data: Segmentation["data"]) => data.seriesCollapsed?.[0]?.[0]?.value ?? 0;
  const summary = (pair: { num: Segmentation["data"]; den: Segmentation["data"] }): KeyMetricsGoalSide => ({
    num: total(pair.num), den: total(pair.den), value: ratio(total(pair.num), total(pair.den)),
  });
  // 배포일이 낀 주는 전·후 양쪽에 나오므로 한 점으로 합친다
  const byWeek = new Map<string, { num: number; den: number }>();
  for (const pair of [sides.before, sides.after]) {
    pair.den.xValues.forEach((x, index) => {
      const period = x.slice(0, 10);
      const entry = byWeek.get(period) ?? { num: 0, den: 0 };
      entry.num += pair.num.series[0]?.[index] ?? 0;
      entry.den += pair.den.series[0]?.[index] ?? 0;
      byWeek.set(period, entry);
    });
  }
  return {
    ...baseGoal(goal),
    unit: goal.measure === "events" ? "회" : "명",
    before: summary(sides.before),
    after: summary(sides.after),
    weeks: [...byWeek].sort(([a], [b]) => a.localeCompare(b)).map(([period, { num, den }]) => ({
      period, partial: period === thisWeek, value: den >= MIN_WEEK_SAMPLE ? ratio(num, den) : null,
    })),
  };
}

async function timeGoal(goal: Extract<GoalConfig, { format: "time" }>, before: [string, string], after: [string, string], thisWeek: string, funnel: FunnelCall): Promise<KeyMetricsGoal> {
  const measure = async ([start, end]: [string, string]) => {
    const row = (await funnel([goal.from, goal.to], start, end, "3600")).data[0];
    return { n: row?.cumulativeRaw[1] ?? 0, median: Math.round((row?.medianTransTimes?.[1] ?? 0) / 1000) };
  };
  const side = (result: { n: number; median: number }): KeyMetricsGoalSide => ({ num: null, den: result.n, value: result.n ? result.median : null });
  const weeks: KeyMetricsGoal["weeks"] = [];
  for (let week = mondayOf(before[0]); week <= after[1]; week = addDays(week, 7)) {
    const result = await measure([week < before[0] ? before[0] : week, minDate(addDays(week, 6), after[1])]);
    weeks.push({ period: week, partial: week === thisWeek, value: result.n >= MIN_WEEK_SAMPLE ? result.median : null });
  }
  return { ...baseGoal(goal), unit: "명", before: side(await measure(before)), after: side(await measure(after)), weeks };
}
