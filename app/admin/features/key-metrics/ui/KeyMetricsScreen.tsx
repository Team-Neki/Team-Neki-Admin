"use client";

import { useState, type ReactNode } from "react";
import ReloadOutlined from "@ant-design/icons/ReloadOutlined";
import { Alert, Button, Card, Collapse, Empty, Segmented, Select, Spin, Typography } from "antd";
import type { KeyMetricsPeriod, KeyMetricsSnapshot, KeyMetricsTab, KeyMetricsUnit } from "../../../types";
import { AdminPageHeader } from "../../../shared/ui/AdminPageHeader";
import { bucket, changePct, formatNumber, monthDay, signed, TAB_COLOR, TAB_LABEL, UNIT } from "../model/key-metrics-format";
import { useKeyMetrics } from "../model/useKeyMetrics";
import { BarList, Heatmap, LineChart, type LineMarker } from "./KeyMetricsCharts";
import { KeyMetricsGoalCard } from "./KeyMetricsGoalCard";
import styles from "./KeyMetricsScreen.module.css";

const { Text } = Typography;

type Section = "overview" | "sprint" | "tabs";
const SECTIONS = [
  { label: "개요", value: "overview" },
  { label: "스프린트 돌아보기", value: "sprint" },
  { label: "탭별 상세", value: "tabs" },
] satisfies Array<{ label: string; value: Section }>;
const TABS: KeyMetricsTab[] = ["map", "pose", "archiving"];
const CORE_ACTION: Record<KeyMetricsTab, { key: "booth_select" | "pose_detail_click" | "photo_upload"; label: string }> = {
  map: { key: "booth_select", label: "부스를 고른 사람" },
  pose: { key: "pose_detail_click", label: "포즈 상세를 본 사람" },
  archiving: { key: "photo_upload", label: "사진을 올린 사람" },
};
const VIEW_KEY = { map: "map_view", pose: "pose_view", archiving: "archiving_view" } as const;
const TAB_TEXT: Record<KeyMetricsTab, { funnel: string; entry: string; retention: string; retentionWho: string }> = {
  map: { funnel: "부스 찾기 퍼널", entry: "지도에", retention: "부스 선택 재사용", retentionWho: "부스를 고른" },
  pose: { funnel: "포즈 탐색 퍼널", entry: "포즈 탭에", retention: "포즈 상세 재사용", retentionWho: "포즈 상세를 본" },
  archiving: { funnel: "사진 저장 퍼널", entry: "아카이빙에", retention: "사진 업로드 재사용", retentionWho: "사진을 올린" },
};
const ALL_UNITS: KeyMetricsUnit[] = ["day", "week", "month"];
const ACTIVE_LABEL: Record<KeyMetricsUnit, string> = { day: "DAU", week: "WAU", month: "MAU" };

type ChartKey = "active" | "reach" | "search" | "fail" | "upload" | "retention";
type Picks = Record<ChartKey, KeyMetricsUnit>;
type SetPick = (key: ChartKey, unit: KeyMetricsUnit) => void;

const round1 = (value: number) => Math.round(value * 10) / 10;
const fullPeriods = (rows: KeyMetricsPeriod[]) => rows.filter((row) => !row.partial);
const markersOf = (data: KeyMetricsSnapshot): LineMarker[] => data.releaseMarkers.map((release) => ({ period: release.date, label: release.name }));
const rowsOf = (rows: KeyMetricsPeriod[]) => rows.map((row) => ({ period: row.period, partial: row.partial, values: row.values as Record<string, number | null> }));
const updown = (value: number) => (value > 0 ? "늘었어요" : value < 0 ? "줄었어요" : "같아요");
const toneOf = (value: number | null) => (value === null || value === 0 ? undefined : value > 0 ? styles.good : styles.bad);

function UnitSwitch({ value, onChange, units = ALL_UNITS }: { value: KeyMetricsUnit; onChange: (unit: KeyMetricsUnit) => void; units?: KeyMetricsUnit[] }) {
  return <Segmented<KeyMetricsUnit> size="small" value={value} onChange={onChange} aria-label="기간 단위"
    options={units.map((unit) => ({ value: unit, label: UNIT[unit].name }))} />;
}

function Change({ value, prefix = "" }: { value: number | null; prefix?: string }) {
  return <p className={styles.change}>{prefix}<span className={toneOf(value)}>{signed(value)}</span></p>;
}

function CardHead({ title, children }: { title: string; children?: ReactNode }) {
  return <div className={styles.cardHead}><h3 className={styles.cardTitle}>{title}</h3>{children}</div>;
}

function OverviewSection({ data, picks, setPick, onOpenTab }: { data: KeyMetricsSnapshot; picks: Picks; setPick: SetPick; onOpenTab: (tab: KeyMetricsTab) => void }) {
  const days = fullPeriods(data.series.day);
  const weeks = fullPeriods(data.series.week);
  const months = fullPeriods(data.series.month);
  const [w1, w0] = [weeks.at(-1), weeks.at(-2)];
  const kpis = [
    { label: "어제 DAU", title: "하루 사용자", now: days.at(-1), before: days.at(-8) },
    { label: "지난주 WAU", title: "주간 사용자", now: w1, before: w0 },
    { label: "지난달 MAU", title: "월간 사용자", now: months.at(-1), before: months.at(-2) },
  ];
  const reach = data.series[picks.reach].map((row) => ({
    period: row.period,
    partial: row.partial,
    values: Object.fromEntries(TABS.map((tab) => [tab, row.values.active ? round1((row.values[VIEW_KEY[tab]] / row.values.active) * 100) : 0])),
  }));
  const platformTotal = data.platforms.reduce((sum, row) => sum + row.value, 0);
  return <>
    <div className={styles.grid3}>
      {TABS.map((tab) => <Card key={tab} className={`content-card ${styles.tile}`}>
        <h3 className={styles.cardTitle}>{TAB_LABEL[tab]}</h3>
        <Text type="secondary" className={styles.caption}>지난주 {CORE_ACTION[tab].label}</Text>
        <p className={styles.big}>{w1 ? `${formatNumber(w1.values[CORE_ACTION[tab].key])}명` : "—"}</p>
        <Change prefix="전주 대비 " value={w1 && w0 ? changePct(w1.values[CORE_ACTION[tab].key], w0.values[CORE_ACTION[tab].key]) : null} />
        <Button type="link" className={styles.more} onClick={() => onOpenTab(tab)}>자세히 보기 →</Button>
      </Card>)}
    </div>
    <Card className="content-card">
      <div className={styles.cardHead}>
        <div className={styles.kpis}>
          {kpis.map((kpi) => <div key={kpi.label}>
            <Text type="secondary"><abbr title={kpi.title}>{kpi.label}</abbr></Text>
            <p className={styles.big}>{kpi.now ? formatNumber(kpi.now.values.active) : "—"}</p>
            <Change value={kpi.now && kpi.before ? changePct(kpi.now.values.active, kpi.before.values.active) : null} />
          </div>)}
        </div>
        <UnitSwitch value={picks.active} onChange={(unit) => setPick("active", unit)} />
      </div>
      <LineChart label="사용자 수와 신규 설치 추이" unit={picks.active} rows={rowsOf(data.series[picks.active])} format={formatNumber} markers={markersOf(data)}
        series={[{ key: "active", label: ACTIVE_LABEL[picks.active], color: TAB_COLOR.pose }, { key: "installs", label: "신규 설치", color: TAB_COLOR.map }]} />
      <p className={styles.hint}>같은 사람이 여러 번 써도 한 번만 세요. 점선은 아직 끝나지 않은 기간, 세로 점선은 배포한 날이에요.</p>
    </Card>
    <Collapse className={styles.collapse} items={[{
      key: "usage",
      label: "언제, 어디서 쓰나요",
      children: <div className={styles.grid2}>
        <div>
          <h3 className={styles.cardTitle}>요일·시간대</h3>
          <Text type="secondary" className={styles.caption}>최근 4주(한국 시간), 그 시간에 앱을 쓴 평균 사람 수</Text>
          <Heatmap cells={data.hourly} />
        </div>
        <div>
          <h3 className={styles.cardTitle}>기기</h3>
          <Text type="secondary" className={styles.caption}>최근 30일 사용자</Text>
          <BarList label="플랫폼별 사용자" color={TAB_COLOR.pose}
            items={data.platforms.map((row) => ({ ...row, text: `${formatNumber(row.value)}명 · ${platformTotal ? Math.round((row.value / platformTotal) * 100) : 0}%` }))} />
          <CardHead title="탭별 도달률"><UnitSwitch value={picks.reach} onChange={(unit) => setPick("reach", unit)} /></CardHead>
          <Text type="secondary" className={styles.caption}>사용자 중 그 탭에 들어간 비율 (아카이빙은 첫 화면이라 높아요)</Text>
          <LineChart label="탭별 도달률 추이" unit={picks.reach} rows={reach} format={(value) => `${value}%`} markers={markersOf(data)}
            series={TABS.map((tab) => ({ key: tab, label: TAB_LABEL[tab], color: TAB_COLOR[tab] }))} />
        </div>
      </div>,
    }]} />
  </>;
}

function SprintSection({ data }: { data: KeyMetricsSnapshot }) {
  const [selected, setSelected] = useState(data.releases[0]?.date);
  const release = data.releases.find((item) => item.date === selected) ?? data.releases[0];
  if (!release) return <Card className="content-card"><Empty description="최근 90일 안에 목표를 정한 배포가 없어요." /></Card>;
  const improved = release.goals.filter((goal) => {
    const { before, after } = goal;
    if (before.value === null || after.value === null || before.value === after.value) return false;
    return goal.better === "down" ? after.value < before.value : after.value > before.value;
  }).length;
  const days = Math.round((Date.parse(release.after[1]) - Date.parse(release.after[0])) / 86_400_000) + 1;
  return <>
    <Card className="content-card">
      <div className={styles.pickRow}>
        <Text>배포</Text>
        <Select aria-label="배포 선택" value={release.date} onChange={setSelected} className={styles.pick}
          options={data.releases.map((item) => ({ value: item.date, label: `${monthDay(item.date)} ${item.name}` }))} />
      </div>
      <Text type="secondary" className={styles.caption}>{release.note}</Text>
      <p className={styles.verdict}>
        배포 전 {monthDay(release.before[0])}~{monthDay(release.before[1])}와 배포 후 {monthDay(release.after[0])}~{monthDay(release.after[1])}를 비교하면,{" "}
        <strong>목표 {release.goals.length}개 중 {improved}개가 좋아졌어요.</strong>
        {days < 28 ? ` 배포 후 ${days}일치라 더 지켜봐야 해요.` : ""}
      </p>
    </Card>
    <div className={styles.grid3}>
      {release.goals.map((goal, index) => <KeyMetricsGoalCard key={goal.label} goal={goal} release={release}
        color={[TAB_COLOR.pose, TAB_COLOR.map, TAB_COLOR.archiving][index % 3]} />)}
    </div>
    {release.unmeasured.length > 0 && <ul className={styles.unmeasured}>
      {release.unmeasured.map((text) => <li key={text}>따로 못 보는 것 · {text}</li>)}
    </ul>}
    <p className={styles.hint}>배포 전 4주와 배포 후 4주를 비율로 비교해요. 같은 시기의 마케팅·시즌 영향도 섞여 있어요. 배포일·목표는 레포의 key-metrics-releases.ts에서 정해요.</p>
  </>;
}

function TabSection({ data, tab, onTabChange, picks, setPick }: { data: KeyMetricsSnapshot; tab: KeyMetricsTab; onTabChange: (tab: KeyMetricsTab) => void; picks: Picks; setPick: SetPick }) {
  const funnel = data.funnels.find((item) => item.tab === tab);
  const retentionUnit = picks.retention === "month" ? "month" : "week";
  const retention = data.retention[retentionUnit].find((item) => item.tab === tab);
  const steps = funnel?.steps ?? [];
  const drop = steps.slice(1).map((step, index) => ({
    from: steps[index].step, to: step.step, stop: steps[index].users ? 1 - step.users / steps[index].users : 0,
  })).sort((a, b) => b.stop - a.stop)[0];
  const text = TAB_TEXT[tab];
  return <>
    <Segmented<KeyMetricsTab> value={tab} onChange={onTabChange} aria-label="탭 선택"
      options={TABS.map((value) => ({ value, label: TAB_LABEL[value] }))} />
    <div className={styles.grid3}>
      <Card className="content-card">
        <h3 className={styles.cardTitle}>{text.funnel}</h3>
        <Text type="secondary" className={styles.caption}>최근 30일 · {text.entry} 들어온 100명 중 몇 명이 다음 단계까지 갔는지</Text>
        <BarList label={`${TAB_LABEL[tab]} 퍼널 단계별 사용자 수`} color={TAB_COLOR[tab]}
          items={steps.map((step) => ({ label: step.step, value: step.users, text: `${formatNumber(step.users)}명 · 100명 중 ${Math.round(step.pctFirst)}명` }))} />
        {drop && <p className={styles.drop}>가장 많이 멈추는 곳: {drop.from} → {drop.to} ({Math.round(drop.stop * 100)}%가 여기서 멈춰요)</p>}
      </Card>
      <Card className="content-card">
        <CardHead title={text.retention}>
          <UnitSwitch units={["week", "month"]} value={retentionUnit} onChange={(unit) => setPick("retention", unit)} />
        </CardHead>
        <Text type="secondary" className={styles.caption}>
          {text.retentionWho} 사람이 {retentionUnit === "week" ? "N주" : "N개월"} 뒤 다시 한 비율 · 시작 {retention ? formatNumber(retention.startUsers) : "—"}명
          {retention && retention.startUsers < 30 ? " (표본이 작아 참고만)" : ""}
        </Text>
        <BarList label={`${TAB_LABEL[tab]} 기간별 재사용 비율`} color={TAB_COLOR[tab]}
          items={(retention?.rows ?? []).map((row) => ({ label: UNIT[retentionUnit].later(row.n), value: row.pct, text: `${row.pct}% · ${row.retained}명` }))} />
      </Card>
      {tab === "map" && <Card className="content-card">
        <h3 className={styles.cardTitle}>많이 고른 브랜드</h3>
        <Text type="secondary" className={styles.caption}>최근 30일 부스 선택 횟수</Text>
        <BarList label="최근 30일 브랜드별 부스 선택 횟수" color={TAB_COLOR.map} items={data.brands.map((row) => ({ ...row, text: `${formatNumber(row.value)}회` }))} />
      </Card>}
      {tab === "pose" && <Card className="content-card">
        <h3 className={styles.cardTitle}>인원수별 포즈 상세 클릭</h3>
        <Text type="secondary" className={styles.caption}>최근 30일 · 2인이 많은 건 기본 필터 값 때문일 수 있어요</Text>
        <BarList label="최근 30일 인원수별 포즈 상세 클릭 수" color={TAB_COLOR.pose} items={data.people.map((row) => ({ label: `${row.label}인`, value: row.value, text: `${formatNumber(row.value)}회` }))} />
      </Card>}
      {tab === "archiving" && <Card className="content-card">
        <CardHead title="사진 업로드 사용자"><UnitSwitch value={picks.upload} onChange={(unit) => setPick("upload", unit)} /></CardHead>
        <Text type="secondary" className={styles.caption}>그 기간에 사진을 한 장이라도 올린 사람</Text>
        <LineChart label="사진 업로드 사용자 추이" unit={picks.upload} rows={rowsOf(data.series[picks.upload])} format={formatNumber} markers={markersOf(data)}
          series={[{ key: "photo_upload", label: "사진 업로드", color: TAB_COLOR.archiving }]} />
      </Card>}
    </div>
    {tab === "map" && <SearchSection data={data} picks={picks} setPick={setPick} />}
  </>;
}

function SearchSection({ data, picks, setPick }: { data: KeyMetricsSnapshot; picks: Picks; setPick: SetPick }) {
  const weeks = fullPeriods(data.series.week);
  const [w1, w0] = [weeks.at(-1), weeks.at(-2)];
  const searches = data.search30.matched + data.search30.unmatched;
  const searchChange = w1 && w0 ? changePct(w1.values.search_view, w0.values.search_view) : null;
  const failRows = bucket(data.searchDaily, picks.fail, ["matched", "unmatched"], data.today).map((row) => {
    const total = row.values.matched + row.values.unmatched;
    return { period: row.period, partial: row.partial, values: { fail: total >= 5 ? round1((row.values.unmatched / total) * 100) : null } };
  });
  return <>
    <h2 className={styles.subhead}>지도 검색 <span className={styles.pill}>7차</span></h2>
    <div className={styles.grid3}>
      <Card className="content-card">
        <h3 className={styles.cardTitle}>검색 사용자</h3>
        <Text type="secondary" className={styles.caption}>지난주 검색 화면에 들어온 사람</Text>
        <p className={styles.big}>{w1 ? formatNumber(w1.values.search_view) : "—"}명</p>
        <p className={styles.change}>
          지난주 사용자의 {w1?.values.active ? round1((w1.values.search_view / w1.values.active) * 100) : "—"}% · 전주 대비{" "}
          <span className={toneOf(searchChange)}>{signed(searchChange)}</span>
        </p>
      </Card>
      <Card className="content-card">
        <h3 className={styles.cardTitle}>결과 없음 비율</h3>
        <Text type="secondary" className={styles.caption}>최근 30일 검색 중 결과가 없었던 비율 (낮을수록 좋아요)</Text>
        <p className={styles.big}>{searches ? `${round1((data.search30.unmatched / searches) * 100)}%` : "—"}</p>
        <p className={styles.change}>검색 {formatNumber(searches)}회 중</p>
      </Card>
      <Card className="content-card">
        <h3 className={styles.cardTitle}>결과가 없었던 검색어</h3>
        <Text type="secondary" className={styles.caption}>최근 30일 · 매장 추가·동의어 사전 후보</Text>
        <BarList label="결과가 없었던 검색어" color={TAB_COLOR.map} items={data.failedQueries.map((row) => ({ ...row, text: `${formatNumber(row.value)}회` }))} />
      </Card>
    </div>
    <div className={styles.grid2}>
      <Card className="content-card">
        <CardHead title="검색 사용 추이"><UnitSwitch value={picks.search} onChange={(unit) => setPick("search", unit)} /></CardHead>
        <Text type="secondary" className={styles.caption}>검색 진입 → 결과 받음 → 후보 선택 (명)</Text>
        <LineChart label="검색 사용자 추이" unit={picks.search} rows={rowsOf(data.series[picks.search])} format={formatNumber} markers={markersOf(data)}
          series={[{ key: "search_view", label: "검색 진입", color: TAB_COLOR.pose }, { key: "search_result", label: "결과 받음", color: TAB_COLOR.archiving }, { key: "search_pick", label: "후보 선택", color: TAB_COLOR.map }]} />
      </Card>
      <Card className="content-card">
        <CardHead title="결과 없음 비율 추이"><UnitSwitch value={picks.fail} onChange={(unit) => setPick("fail", unit)} /></CardHead>
        <Text type="secondary" className={styles.caption}>검색이 5회 미만인 기간은 빼요</Text>
        <LineChart label="결과 없음 비율 추이" unit={picks.fail} rows={failRows} format={(value) => `${value}%`} markers={markersOf(data)}
          series={[{ key: "fail", label: "결과 없음", color: TAB_COLOR.map }]} />
      </Card>
    </div>
  </>;
}

const GLOSSARY: Array<[string, string]> = [
  ["DAU · WAU · MAU", "하루·한 주·한 달 동안 앱을 한 번이라도 쓴 사람 수. 같은 사람은 한 번만 세요."],
  ["퍼널", "여러 단계를 차례로 거친 사람 수. 막대가 갑자기 짧아지는 곳이 가장 많이 멈추는 곳이에요."],
  ["재사용률", "어떤 행동을 한 사람이 N주(N개월) 뒤 같은 행동을 다시 한 비율. 기능이 다시 쓸 만한지 보여줘요."],
  ["도달률", "앱을 쓴 사람 중 그 탭에 들어간 사람의 비율."],
  ["±N%", "바로 앞 기간과 비교한 변화."],
  ["이벤트", "사용자 _active, 설치 [Amplitude] Application Installed, 탭 진입 map_view·pose_view·archiving_view, 핵심 행동 booth_select·pose_detail_click·photo_upload, 검색 map_search_view·map_search_result·map_search_candidate_select."],
];

export function KeyMetricsScreen() {
  const { data, syncing, loading, error, cooldownRemaining, sync } = useKeyMetrics();
  const [section, setSection] = useState<Section>("overview");
  const [tab, setTab] = useState<KeyMetricsTab>("map");
  const [picks, setPicks] = useState<Picks>({ active: "week", reach: "week", search: "week", fail: "week", upload: "week", retention: "week" });
  const setPick: SetPick = (key, unit) => setPicks((current) => ({ ...current, [key]: unit }));
  const openTab = (next: KeyMetricsTab) => { setTab(next); setSection("tabs"); };
  const syncLabel = syncing ? "동기화 중" : cooldownRemaining > 0 ? `${Math.ceil(cooldownRemaining / 60)}분 후 가능` : "지금 동기화";
  const weeks = data ? fullPeriods(data.series.week) : [];
  const [w1, w0] = [weeks.at(-1), weeks.at(-2)];
  return <>
    <AdminPageHeader title="핵심 지표" action={<Button icon={<ReloadOutlined />} loading={syncing} disabled={syncing || cooldownRemaining > 0} onClick={() => void sync()}>{syncLabel}</Button>} />
    <p className={styles.lede}>
      {w1 && w0
        ? <>지난주 <strong>{formatNumber(w1.values.active)}명</strong>이 NEKI를 썼어요. 전주보다 {updown(w1.values.active - w0.values.active)} ({signed(changePct(w1.values.active, w0.values.active))}).</>
        : "Amplitude에서 지표를 받아오면 여기에 요약이 나와요."}
    </p>
    <div className={styles.status}>
      <Segmented<Section> value={section} onChange={setSection} options={SECTIONS} aria-label="핵심 지표 보기" />
      <Text type="secondary">
        {syncing ? "Amplitude에서 받아오는 중이에요. 몇 분 걸려요." : data ? `마지막 동기화 ${new Date(data.syncedAt).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" })}` : "아직 동기화 전이에요"}
      </Text>
    </div>
    {error && <Alert type="error" showIcon title={error} />}
    {loading || (!data && syncing) ? <div className={styles.loading}><Spin /></div>
      : !data ? <Card className="content-card"><Empty description="아직 동기화한 데이터가 없어요. 지금 동기화를 눌러 Amplitude에서 받아오세요." /></Card>
      : <div className={styles.stack}>
        {section === "overview" && <OverviewSection data={data} picks={picks} setPick={setPick} onOpenTab={openTab} />}
        {section === "sprint" && <SprintSection data={data} />}
        {section === "tabs" && <TabSection data={data} tab={tab} onTabChange={setTab} picks={picks} setPick={setPick} />}
        <Collapse className={styles.collapse} items={[{
          key: "glossary",
          label: "용어 설명",
          children: <dl className={styles.glossary}>{GLOSSARY.map(([term, text]) => [<dt key={`t-${term}`}>{term}</dt>, <dd key={`d-${term}`}>{text}</dd>])}</dl>,
        }]} />
      </div>}
  </>;
}
