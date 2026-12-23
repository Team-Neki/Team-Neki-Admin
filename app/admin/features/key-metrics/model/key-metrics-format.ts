import type { KeyMetricsGoal, KeyMetricsTab, KeyMetricsUnit } from "../../../types";

export const TAB_LABEL: Record<KeyMetricsTab, string> = { map: "지도", pose: "포즈", archiving: "아카이빙" };
export const TAB_COLOR: Record<KeyMetricsTab, string> = { map: "#f55243", pose: "#202227", archiving: "#858997" };
export const DAY_NAMES = ["월", "화", "수", "목", "금", "토", "일"];

export const formatNumber = (value: number) => new Intl.NumberFormat("ko-KR").format(value);
export const monthDay = (iso: string) => `${Number(iso.slice(5, 7))}/${Number(iso.slice(8, 10))}`;
export const changePct = (current: number, previous: number) => (previous ? Math.round(((current - previous) / previous) * 100) : null);
export const signed = (value: number | null, suffix = "%") => (value === null ? "—" : `${value > 0 ? "+" : ""}${value}${suffix}`);

export const formatSeconds = (seconds: number) => (seconds >= 60 ? `${Math.floor(seconds / 60)}분 ${seconds % 60}초` : `${seconds}초`);

// 목표 값 표시: rate는 %, avg는 회, time은 초
export const formatGoalValue = (goal: KeyMetricsGoal, value: number | null) => {
  if (value === null) return "—";
  if (goal.format === "time") return formatSeconds(value);
  return `${value}${goal.format === "avg" ? "회" : "%"}`;
};

export const goalDiff = (goal: KeyMetricsGoal) => {
  const { before, after } = goal;
  if (before.value === null || after.value === null) return null;
  const diff = Math.round((after.value - before.value) * 10) / 10;
  const good = goal.better === "down" ? diff < 0 : diff > 0;
  const text = goal.format === "time"
    ? `${diff > 0 ? "+" : "−"}${formatSeconds(Math.abs(diff))}`
    : `${diff > 0 ? "+" : ""}${diff}${goal.format === "avg" ? "회" : "%p"}`;
  return { diff, good, text };
};

export const goalSample = (goal: KeyMetricsGoal) => {
  const { before, after } = goal;
  if (goal.format === "time") return `전 ${formatNumber(before.den)}명 · 후 ${formatNumber(after.den)}명이 부스를 고른 기준 (중간값)`;
  if (goal.format === "avg") return `전 ${formatNumber(before.den)}명이 ${formatNumber(before.num ?? 0)}회 · 후 ${formatNumber(after.den)}명이 ${formatNumber(after.num ?? 0)}회`;
  return `전 ${formatNumber(before.den)}${goal.unit} 중 ${formatNumber(before.num ?? 0)} · 후 ${formatNumber(after.den)}${goal.unit} 중 ${formatNumber(after.num ?? 0)}`;
};

export const MIN_GOAL_SAMPLE = 20;

const DAY_MS = 86_400_000;
const addDays = (iso: string, days: number) => new Date(Date.parse(`${iso.slice(0, 10)}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
const dayOfWeek = (iso: string) => (new Date(`${iso.slice(0, 10)}T00:00:00Z`).getUTCDay() + 6) % 7;
export const weekOf = (iso: string) => addDays(iso, -dayOfWeek(iso));

// 기간 단위별 표시 방법
export const UNIT: Record<KeyMetricsUnit, { name: string; start: (iso: string) => string; tick: (period: string) => string; tip: (period: string) => string; later: (n: number) => string }> = {
  day: { name: "일", start: (iso) => iso.slice(0, 10), tick: monthDay, tip: (p) => `${monthDay(p)} (${DAY_NAMES[dayOfWeek(p)]})`, later: (n) => `${n}일 후` },
  week: { name: "주", start: weekOf, tick: monthDay, tip: (p) => `${monthDay(p)}~${monthDay(addDays(p, 6))} 주`, later: (n) => `${n}주 후` },
  month: { name: "월", start: (iso) => `${iso.slice(0, 7)}-01`, tick: (p) => `${Number(p.slice(5, 7))}월`, tip: (p) => `${p.slice(0, 4)}년 ${Number(p.slice(5, 7))}월`, later: (n) => `${n}개월 후` },
};

// 일별 행을 주·월로 묶어 더한다 (횟수처럼 더할 수 있는 값만)
export const bucket = <K extends string>(rows: Array<{ period: string } & Record<K, number>>, unit: KeyMetricsUnit, keys: K[], today: string) => {
  const out = new Map<string, { period: string; partial: boolean; values: Record<K, number> }>();
  for (const row of rows) {
    const period = UNIT[unit].start(row.period);
    const entry = out.get(period) ?? { period, partial: period === UNIT[unit].start(today), values: Object.fromEntries(keys.map((key) => [key, 0])) as Record<K, number> };
    for (const key of keys) entry.values[key] += row[key] ?? 0;
    out.set(period, entry);
  }
  return [...out.values()];
};
