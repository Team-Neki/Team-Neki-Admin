"use client";

import {
  Alert,
  App,
  Badge,
  Button,
  Card,
  Checkbox,
  ConfigProvider,
  DatePicker,
  Descriptions,
  Empty,
  Flex,
  Form,
  Input,
  Layout,
  Menu,
  Modal,
  Radio,
  Result,
  Select,
  Segmented,
  Space,
  Spin,
  Statistic,
  Table,
  Tabs,
  Tag,
  Tooltip,
  Typography,
  type MenuProps,
  type TableProps,
} from "antd";
import koKR from "antd/locale/ko_KR";
import PlusOutlined from "@ant-design/icons/PlusOutlined";
import ArrowLeftOutlined from "@ant-design/icons/ArrowLeftOutlined";
import dayjs, { type Dayjs } from "dayjs";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { adminAdapter } from "./admin-adapter";
import { AnalyticsScreen, useAnalyticsMetrics } from "./features/analytics";
import { ChangelogScreen } from "./features/changelog";
import { BrandNewsScreen } from "./features/brand-news";
import { BrandScreen } from "./features/brands";
import { ManualBoothScreen } from "./features/manual-booths";
import { PoseScreen } from "./features/poses";
import { AdminProfile, AdminSessionBoundary, LogoutButton } from "./features/auth";
import type { AdminUser } from "./types";
import { InstagramMetricsScreen } from "./features/instagram";
import { KeyMetricsScreen } from "./features/key-metrics";
import { AdminPageHeader } from "./shared/ui/AdminPageHeader";
import type {
  AdminSnapshot,
  DashboardGranularity,
  DashboardMetricKey,
  DashboardMetricValue,
  DashboardMetrics,
  DashboardTrendPoint,
  DictionaryDraft,
  DictionaryRecord,
  LoadMode,
  NotificationAudience,
  NotificationDraft,
  NotificationRecipient,
  NotificationRecord,
  QrParsingRule,
} from "./types";
import { mockQrParsingRules } from "./mock-analytics-events";

const { Header, Content, Sider } = Layout;
const { Text, Title, Paragraph } = Typography;


type ViewKey = "dashboard" | "notifications" | "stores" | "brands" | "brand-news" | "dictionary" | "poses" | "analytics" | "key-metrics" | "instagram" | "qr-parsing" | "changelog";

const EMPTY_SNAPSHOT: AdminSnapshot = { notifications: [], dictionaries: [], analyticsEvents: [] };

const VIEW_META: Record<ViewKey, { title: string }> = {
  dashboard: { title: "사용자 지표" },
  notifications: { title: "수동 알림" },
  stores: { title: "부스 관리" },
  brands: { title: "브랜드 관리" },
  "brand-news": { title: "브랜드 소식" },
  dictionary: { title: "사전 관리" },
  poses: { title: "포즈 관리" },
  analytics: { title: "Amplitude 지표" },
  "key-metrics": { title: "핵심 지표" },
  instagram: { title: "Instagram 지표" },
  "qr-parsing": { title: "QR 파싱 로직" },
  changelog: { title: "변경 로그" },
};

const menuItems: MenuProps["items"] = [
  { key: "dashboard", label: "대시보드" },
  {
    type: "group",
    label: "운영",
    children: [
      { key: "notifications", label: "수동 알림" },
      { key: "stores", label: "부스 관리" },
      { key: "brands", label: "브랜드 관리" },
      { key: "brand-news", label: "브랜드 소식" },
      { key: "dictionary", label: "사전 관리" },
      { key: "poses", label: "포즈 관리" },
      { key: "analytics", label: "Amplitude 지표" },
      { key: "key-metrics", label: "핵심 지표" },
      { key: "instagram", label: "Instagram 지표" },
    ],
  },
  {
    type: "group",
    label: "정보",
    children: [
      { key: "changelog", label: "변경 로그" },
    ],
  },
];

const mobileNavItems: Array<{ key: ViewKey; label: string }> = [
  { key: "dashboard", label: "대시보드" },
  { key: "notifications", label: "수동 알림" },
  { key: "stores", label: "부스" },
  { key: "brands", label: "브랜드" },
  { key: "brand-news", label: "브랜드 소식" },
  { key: "dictionary", label: "사전" },
  { key: "poses", label: "포즈" },
  { key: "analytics", label: "Amplitude 지표" },
  { key: "key-metrics", label: "핵심 지표" },
  { key: "instagram", label: "Instagram 지표" },
  { key: "changelog", label: "변경 로그" },
];

const audienceLabel = (audience: NotificationAudience, recipients: NotificationRecipient[] = []) => {
  if (audience === "all") return "전체 동의 사용자";
  if (audience === "android") return "Android";
  if (audience === "ios") return "iOS";
  if (recipients.length === 0) return "특정 사용자";
  return recipients.length === 1 ? recipients[0].nickname : `${recipients[0].nickname} 외 ${recipients.length - 1}명`;
};

const deliveryLabel = (delivery: NotificationDraft["delivery"]) =>
  delivery === "now" ? "즉시 발송" : "예약 발송";

const formatSchedule = (value?: string) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("ko-KR", { dateStyle: "medium", timeStyle: "short" }).format(date);
};

function LoadingPanel({ label }: { label: string }) {
  return (
    <Card className="state-card" aria-live="polite">
      <Spin size="large" />
      <Title level={4}>{label}</Title>
      <Text type="secondary">잠시만 기다려 주세요.</Text>
    </Card>
  );
}

function ErrorPanel({ onRetry }: { onRetry: () => void }) {
  return (
    <Card className="state-card">
      <Result
        status="error"
        title="운영 데이터를 불러오지 못했습니다"
        subTitle="일시적인 문제일 수 있습니다. 잠시 후 다시 시도해 주세요."
        extra={<Button type="primary" onClick={onRetry}>다시 불러오기</Button>}
      />
    </Card>
  );
}

const DASHBOARD_PRESET_OPTIONS = [
  { label: "오늘", value: "day" },
  { label: "이번 주", value: "week" },
  { label: "이번 달", value: "month" },
] satisfies Array<{ label: string; value: Exclude<DashboardGranularity, "range"> }>;

const DASHBOARD_MIN_DATE = dayjs("2024-01-01");

const DASHBOARD_METRIC_CARDS = [
  { key: "dau", label: "DAU", description: "기준일 활성 사용자" },
  { key: "wau", label: "WAU", description: "최근 7일 활성 사용자" },
  { key: "mau", label: "MAU", description: "최근 30일 활성 사용자" },
] as const;

type DashboardUserSeries = "total" | "android" | "ios";

const DASHBOARD_SERIES_LABELS: Record<DashboardUserSeries, string> = {
  total: "전체",
  android: "Android",
  ios: "iOS",
};

const dashboardPeriodRange = (anchor: Dayjs, granularity: DashboardGranularity, customRange?: [Dayjs, Dayjs] | null) => {
  if (customRange) {
    return { start: customRange[0].startOf("day"), end: customRange[1].endOf("day") };
  }
  if (granularity === "week") return { start: anchor.startOf("week"), end: anchor.endOf("week") };
  if (granularity === "month") return { start: anchor.startOf("month"), end: anchor.endOf("month") };
  return { start: anchor.startOf("day"), end: anchor.endOf("day") };
};

const dashboardPeriodLabel = (anchor: Dayjs, granularity: DashboardGranularity, customRange?: [Dayjs, Dayjs] | null) => {
  const { start, end } = dashboardPeriodRange(anchor, granularity, customRange);
  if (customRange && !start.isSame(end, "day")) return `${start.format("YYYY.MM.DD")} – ${end.format("YYYY.MM.DD")}`;
  if (granularity === "day" || granularity === "range") return start.format("YYYY년 M월 D일");
  if (granularity === "month") return start.format("YYYY년 M월");
  return `${start.format("YYYY.MM.DD")} – ${end.format("YYYY.MM.DD")}`;
};

const dashboardMetricPeriodLabel = (metric?: DashboardMetricValue) => {
  if (!metric) return "—";
  const start = dayjs(metric.startDate);
  const end = dayjs(metric.endDate);
  if (start.isSame(end, "day")) return start.format("YYYY.MM.DD");
  return `${start.format("YYYY.MM.DD")} – ${end.format("MM.DD")}`;
};

const dashboardActiveMetric = (granularity: DashboardGranularity) =>
  granularity === "day" || granularity === "range" ? "DAU" : granularity === "week" ? "WAU" : "MAU";

const dashboardMetricTrend = (metrics: DashboardMetrics | undefined, key: DashboardMetricKey, activeMetric: string) =>
  metrics?.metricTrends?.[key] ?? (activeMetric === key.toUpperCase() ? metrics?.trend ?? [] : []);

function DashboardActivityChart({ points, metric }: { points: DashboardTrendPoint[]; metric: string }) {
  const maxValue = Math.max(...points.map((point) => point.activeUsers), 1);
  return (
    <div className="dashboard-chart-scroll">
      <div className="dashboard-bar-chart" role="list" aria-label={`${metric} 추이`}>
        {points.map((point) => (
          <Tooltip key={point.date} title={`${point.label} · ${point.activeUsers.toLocaleString("ko-KR")}명`}>
            <div
              className="dashboard-bar-column"
              role="listitem"
              tabIndex={0}
              data-value={`${point.activeUsers.toLocaleString("ko-KR")}명`}
              aria-label={`${point.label} ${metric} ${point.activeUsers.toLocaleString("ko-KR")}명`}
            >
              <div className="dashboard-bar-track">
                <span className="dashboard-bar dashboard-bar-active" style={{ height: point.activeUsers === 0 ? 0 : `${Math.max((point.activeUsers / maxValue) * 100, 4)}%` }} />
              </div>
              <span className="dashboard-axis-label">{point.label}</span>
            </div>
          </Tooltip>
        ))}
      </div>
    </div>
  );
}

const dashboardSeriesValue = (point: DashboardTrendPoint, series: DashboardUserSeries) => {
  if (series === "android") return point.androidUsers ?? 0;
  if (series === "ios") return point.iosUsers ?? 0;
  return point.totalUsers ?? 0;
};

function DashboardCumulativeChart({
  points,
  visibleSeries,
}: {
  points: DashboardTrendPoint[];
  visibleSeries: DashboardUserSeries[];
}) {
  const maxValue = Math.max(...points.flatMap((point) => visibleSeries.map((series) => dashboardSeriesValue(point, series))), 1);
  return (
    <div className="dashboard-chart-scroll">
      <div className="dashboard-bar-chart dashboard-bar-chart-grouped" role="list" aria-label="플랫폼별 활성 사용자 추이">
        {points.map((point) => (
          <Tooltip
            key={point.date}
            title={visibleSeries.map((series) => `${DASHBOARD_SERIES_LABELS[series]} ${dashboardSeriesValue(point, series).toLocaleString("ko-KR")}명`).join(" · ")}
          >
            <div
              className="dashboard-bar-column"
              role="listitem"
              tabIndex={0}
              data-value={visibleSeries.map((series) => `${DASHBOARD_SERIES_LABELS[series]} ${dashboardSeriesValue(point, series).toLocaleString("ko-KR")}명`).join(" · ")}
              aria-label={`${point.label} ${visibleSeries.map((series) => `${DASHBOARD_SERIES_LABELS[series]} ${dashboardSeriesValue(point, series).toLocaleString("ko-KR")}명`).join(", ")}`}
            >
              <div className="dashboard-bar-track dashboard-grouped-track">
                {visibleSeries.map((series) => (
                  <span
                    key={series}
                    className={`dashboard-bar dashboard-bar-${series}`}
                    style={{ height: dashboardSeriesValue(point, series) === 0 ? 0 : `${Math.max((dashboardSeriesValue(point, series) / maxValue) * 100, 4)}%` }}
                  />
                ))}
              </div>
              <span className="dashboard-axis-label">{point.label}</span>
            </div>
          </Tooltip>
        ))}
      </div>
    </div>
  );
}

function DashboardChartState({ loading, empty, emptyDescription = "선택한 기간에 사용자 데이터가 없습니다" }: { loading: boolean; empty: boolean; emptyDescription?: string }) {
  if (loading) {
    return <div className="dashboard-chart-state"><Spin /><Text type="secondary">사용자 지표를 불러오고 있어요</Text></div>;
  }
  if (empty) {
    return <div className="dashboard-chart-state"><Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={emptyDescription} /></div>;
  }
  return null;
}

function OverviewScreen({ mode }: { mode: LoadMode }) {
  const [granularity, setGranularity] = useState<DashboardGranularity>("range");
  const [anchorDate, setAnchorDate] = useState(() => dayjs().startOf("day"));
  const [customRange, setCustomRange] = useState<[Dayjs, Dayjs]>(() => {
    const current = dayjs().startOf("day");
    return [current.subtract(6, "day"), current];
  });
  const [metrics, setMetrics] = useState<DashboardMetrics>();
  const [metricsQueryKey, setMetricsQueryKey] = useState("");
  const [dashboardLoading, setDashboardLoading] = useState(true);
  const [dashboardError, setDashboardError] = useState(false);
  const [visibleSeries, setVisibleSeries] = useState<DashboardUserSeries[]>(["total", "android", "ios"]);
  const dashboardRequest = useRef(0);
  const currentDate = dayjs().startOf("day");
  const selectedPeriod = dashboardPeriodRange(anchorDate, granularity, customRange);
  const queryKey = `${granularity}:${selectedPeriod.start.format("YYYY-MM-DD")}:${selectedPeriod.end.startOf("day").format("YYYY-MM-DD")}`;

  const loadDashboardMetrics = useCallback(async () => {
    const request = ++dashboardRequest.current;
    setDashboardLoading(true);
    setDashboardError(false);
    try {
      const [, requestAnchorDate, requestEndDate] = queryKey.split(":");
      const result = await adminAdapter.getDashboardMetrics({
        granularity,
        anchorDate: requestAnchorDate,
        rangeStartDate: requestAnchorDate,
        rangeEndDate: requestEndDate,
      }, mode);
      if (request === dashboardRequest.current) {
        setMetrics(result);
        setMetricsQueryKey(queryKey);
      }
    } catch {
      if (request === dashboardRequest.current) setDashboardError(true);
    } finally {
      if (request === dashboardRequest.current) setDashboardLoading(false);
    }
  }, [granularity, mode, queryKey]);

  useEffect(() => {
    const dashboardLoad = window.setTimeout(() => void loadDashboardMetrics(), 0);
    return () => window.clearTimeout(dashboardLoad);
  }, [loadDashboardMetrics]);

  const currentPresetRange = (preset: Exclude<DashboardGranularity, "range">, anchor: Dayjs) => {
    const period = dashboardPeriodRange(anchor, preset);
    const end = period.end.isAfter(currentDate, "day") ? currentDate : period.end.startOf("day");
    return [period.start.startOf("day"), end] as [Dayjs, Dayjs];
  };
  const currentPeriod = dashboardPeriodRange(currentDate, granularity, granularity === "range" ? [currentDate, currentDate] : currentPresetRange(granularity, currentDate));
  const isCurrentPeriod = selectedPeriod.start.isSame(currentPeriod.start, "day") && selectedPeriod.end.isSame(currentPeriod.end, "day");
  const earliestPeriod = dashboardPeriodRange(DASHBOARD_MIN_DATE, granularity, granularity === "range" ? [DASHBOARD_MIN_DATE, DASHBOARD_MIN_DATE] : currentPresetRange(granularity, DASHBOARD_MIN_DATE));
  const isEarliestPeriod = granularity === "range" || selectedPeriod.start.isSame(earliestPeriod.start, "day");
  const activeMetric = dashboardActiveMetric(granularity);
  const hasCurrentMetrics = metricsQueryKey === queryKey;
  const hasData = Boolean(hasCurrentMetrics && metrics?.hasData);
  const hasPlatformTrendData = Boolean(hasData && metrics?.trend.some((point) => point.totalUsers !== null || point.androidUsers !== null || point.iosUsers !== null));
  const dashboardPending = !dashboardError && (dashboardLoading || !hasCurrentMetrics);
  const movePeriod = (direction: -1 | 1) => {
    if (granularity === "range") return;
    const unit = granularity === "day" ? "day" : granularity;
    setAnchorDate((current) => {
      const next = current.add(direction, unit).startOf("day");
      setCustomRange(currentPresetRange(granularity, next));
      if (next.isBefore(DASHBOARD_MIN_DATE, "day")) return DASHBOARD_MIN_DATE;
      return next.isAfter(currentDate, "day") ? currentDate : next;
    });
  };

  const platformOptions = [
    { label: <span className="dashboard-series-label"><i className="series-total" />전체</span>, value: "total" as const },
    { label: <span className="dashboard-series-label"><i className="series-android" />Android</span>, value: "android" as const },
    { label: <span className="dashboard-series-label"><i className="series-ios" />iOS</span>, value: "ios" as const },
  ].map((option) => ({
    ...option,
    disabled: visibleSeries.length === 1 && visibleSeries.includes(option.value),
  }));

  return (
    <>
      <AdminPageHeader title={VIEW_META.dashboard.title} />

      <Card className="content-card dashboard-date-card" size="small">
        <div className="dashboard-date-toolbar">
          <Segmented<Exclude<DashboardGranularity, "range">>
            name="dashboard-presets"
            value={granularity === "range" ? undefined : granularity}
            options={DASHBOARD_PRESET_OPTIONS}
            onChange={(value) => {
              setGranularity(value);
              setAnchorDate(currentDate);
              setCustomRange(currentPresetRange(value, currentDate));
            }}
            aria-label="조회 기간 프리셋"
          />
          <div className="dashboard-date-controls">
            <Button size="small" disabled={isEarliestPeriod} onClick={() => movePeriod(-1)}>이전</Button>
            <DatePicker.RangePicker
              className="dashboard-range-picker"
              value={customRange}
              allowClear={false}
              inputReadOnly
              minDate={DASHBOARD_MIN_DATE}
              maxDate={currentDate}
              format="YYYY.MM.DD"
              placeholder={["시작일", "종료일"]}
              disabledDate={(date) => date.startOf("day").isBefore(DASHBOARD_MIN_DATE, "day") || date.startOf("day").isAfter(currentDate, "day")}
              onChange={(dates) => {
                if (!dates?.[0] || !dates[1]) return;
                const start = dates[0].startOf("day");
                const end = dates[1].startOf("day");
                setGranularity("range");
                setCustomRange([start, end]);
                setAnchorDate(end);
              }}
              aria-label="조회 기간"
            />
            <Button size="small" disabled={isCurrentPeriod || granularity === "range"} onClick={() => movePeriod(1)}>다음</Button>
          </div>
        </div>
        <div className="dashboard-period-summary" aria-live="polite">
          <Text strong>{dashboardPeriodLabel(anchorDate, granularity, customRange)}</Text>
          {isCurrentPeriod && granularity !== "day" && <Tag color="processing">집계 중</Tag>}
          {dashboardPending && <Spin size="small" />}
          <Text type="secondary">
            {hasCurrentMetrics && metrics && !dashboardLoading ? `${dayjs(metrics.asOfDate).format("YYYY.MM.DD")} 기준 · ${dayjs(metrics.updatedAt).format("HH:mm")} 갱신` : dashboardPending ? "지표 갱신 중" : "조회 기준을 준비하고 있어요"}
          </Text>
        </div>
      </Card>

      {dashboardError && !hasCurrentMetrics ? (
        <Card className="content-card dashboard-error-card" role="alert" aria-live="assertive">
          <Result
            status="error"
            title="사용자 지표를 불러오지 못했습니다"
            subTitle="잠시 후 다시 시도해 주세요."
            extra={<Button type="primary" onClick={() => void loadDashboardMetrics()}>다시 불러오기</Button>}
          />
        </Card>
      ) : (
        <>
          {dashboardError && hasCurrentMetrics && metrics && (
            <Alert className="dashboard-refresh-alert" type="error" showIcon title="새 기준의 사용자 지표를 불러오지 못했습니다" action={<Button size="small" onClick={() => void loadDashboardMetrics()}>다시 시도</Button>} />
          )}

          <section className="dashboard-summary-grid" aria-label="활성 사용자와 총 사용자">
            {DASHBOARD_METRIC_CARDS.map((item) => {
              const metric = metrics?.activeUsers[item.key];
              return (
                <Card key={item.key} size="small" className={`dashboard-stat-card ${activeMetric === item.label ? "dashboard-stat-active" : ""}`}>
                  <Statistic
                    title={<span className="dashboard-stat-title"><strong>{item.label}</strong><small>{item.description}</small></span>}
                    value={hasData ? metric?.value ?? 0 : "—"}
                    loading={dashboardPending && !hasCurrentMetrics}
                    groupSeparator=","
                  />
                  <Text type="secondary" className="dashboard-stat-period">{dashboardPending && !hasCurrentMetrics ? "불러오는 중" : hasData ? dashboardMetricPeriodLabel(metric) : "데이터 없음"}</Text>
                </Card>
              );
            })}
            <Card size="small" className="dashboard-stat-card dashboard-total-card">
              <Statistic
                title={<span className="dashboard-stat-title"><strong>총 사용자</strong><small>Amplitude 신규 사용자 누적</small></span>}
                value={hasData ? metrics?.totalUsers ?? "—" : "—"}
                loading={dashboardPending && !hasCurrentMetrics}
                groupSeparator=","
              />
              <Text type="secondary" className="dashboard-stat-period">{dashboardPending && !hasCurrentMetrics ? "불러오는 중" : hasData && metrics?.totalUsers !== null ? `${dayjs(metrics?.asOfDate).format("YYYY.MM.DD")}까지` : hasData ? "사용자 원장 API 필요" : "데이터 없음"}</Text>
            </Card>
          </section>

          <section className="dashboard-chart-grid" aria-label="사용자 지표 추이" aria-busy={dashboardPending}>
            {DASHBOARD_METRIC_CARDS.map((item) => {
              const metricTrend = metrics && hasCurrentMetrics ? dashboardMetricTrend(metrics, item.key, activeMetric) : [];
              const hasMetricTrend = metricTrend.length > 0;
              return (
                <Card key={`dashboard-chart-${item.key}`} className="content-card dashboard-chart-card">
                  <div className="dashboard-chart-heading">
                    <div><Title level={2}>{item.label} 추이</Title><Text type="secondary">선택한 기간의 {item.description}</Text></div>
                    <Tag>{item.label}</Tag>
                  </div>
                  {metrics && hasCurrentMetrics && hasMetricTrend ? <DashboardActivityChart points={metricTrend} metric={item.label} /> : <DashboardChartState loading={dashboardPending} empty={!hasMetricTrend} />}
                </Card>
              );
            })}

            <Card className="content-card dashboard-chart-card">
              <div className="dashboard-chart-heading dashboard-platform-heading">
                <div><Title level={2}>플랫폼별 활성 사용자 추이</Title><Text type="secondary">전체 및 플랫폼별</Text></div>
                <Checkbox.Group<DashboardUserSeries>
                  name="dashboard-platform-series"
                  className="dashboard-platform-filter"
                  value={visibleSeries}
                  options={platformOptions}
                  onChange={(next) => next.length > 0 && setVisibleSeries(next)}
                  aria-label="누적 사용자 표시 항목"
                />
              </div>
              {metrics && hasCurrentMetrics && hasPlatformTrendData ? <DashboardCumulativeChart points={metrics.trend} visibleSeries={visibleSeries} /> : <DashboardChartState loading={dashboardPending} empty={!hasPlatformTrendData} emptyDescription="플랫폼별 누적 사용자 데이터가 없습니다" />}
              {metrics && hasCurrentMetrics && hasData && (
                metrics.totalUsers !== null && metrics.androidUsers !== null && metrics.iosUsers !== null ? (
                  <div className="dashboard-platform-totals" aria-label="플랫폼별 누적 사용자">
                    <span><i className="series-total" /><small>전체 누적</small><strong>{metrics.totalUsers.toLocaleString("ko-KR")}</strong></span>
                    <span><i className="series-android" /><small>Android 누적</small><strong>{metrics.androidUsers.toLocaleString("ko-KR")}</strong></span>
                    <span><i className="series-ios" /><small>iOS 누적</small><strong>{metrics.iosUsers.toLocaleString("ko-KR")}</strong></span>
                  </div>
                ) : <Text type="secondary" className="dashboard-platform-total-note">총 사용자 원장 API 필요</Text>
              )}
            </Card>
          </section>
        </>
      )}
    </>
  );
}

type NotificationScreenProps = {
  records: NotificationRecord[];
  setRecords: React.Dispatch<React.SetStateAction<NotificationRecord[]>>;
};

type NotificationTabKey = "compose" | "scheduled" | "history";
type NotificationListScope = Exclude<NotificationTabKey, "compose">;

const INITIAL_DRAFT: NotificationDraft = {
  title: "",
  content: "",
  destination: "",
  audience: "all",
  selectedRecipients: [],
  delivery: "now",
  scheduledAt: "",
};

function NotificationComposer({
  onCreated,
  onShowRecords,
}: {
  onCreated: (record: NotificationRecord) => void;
  onShowRecords: (tab: NotificationListScope) => void;
}) {
  const { message } = App.useApp();
  const [draft, setDraft] = useState<NotificationDraft>(INITIAL_DRAFT);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [estimateLoading, setEstimateLoading] = useState(false);
  const [submitLoading, setSubmitLoading] = useState(false);
  const [expectedRecipients, setExpectedRecipients] = useState<number>();
  const [success, setSuccess] = useState<NotificationRecord>();
  const [recipientOptions, setRecipientOptions] = useState<NotificationRecipient[]>([]);
  const [recipientLoading, setRecipientLoading] = useState(false);
  const [recipientError, setRecipientError] = useState("");
  const recipientRequest = useRef(0);

  const recipientChoices = useMemo(() => {
    const choices = new Map<string, NotificationRecipient>();
    [...draft.selectedRecipients, ...recipientOptions].forEach((recipient) => choices.set(recipient.id, recipient));
    return [...choices.values()];
  }, [draft.selectedRecipients, recipientOptions]);

  const searchRecipients = useCallback(async (query: string) => {
    const request = ++recipientRequest.current;
    setRecipientLoading(true);
    setRecipientError("");
    try {
      const result = await adminAdapter.searchNotificationRecipients(query);
      if (request === recipientRequest.current) setRecipientOptions(result);
    } catch {
      if (request === recipientRequest.current) {
        setRecipientOptions([]);
        setRecipientError("사용자를 불러오지 못했습니다.");
      }
    } finally {
      if (request === recipientRequest.current) setRecipientLoading(false);
    }
  }, []);

  const isDirty = Boolean(
    draft.title || draft.content || draft.destination || draft.audience !== "all" ||
    draft.selectedRecipients.length || draft.delivery !== "now" || draft.scheduledAt,
  );

  const openConfirmation = async () => {
    if (!draft.title.trim() || !draft.content.trim()) {
      message.warning("알림 제목과 내용을 모두 입력해 주세요.");
      return;
    }
    if (draft.audience === "selected" && draft.selectedRecipients.length === 0) {
      message.warning("사용자를 1명 이상 선택해 주세요.");
      return;
    }
    if (draft.delivery === "scheduled" && !draft.scheduledAt) {
      message.warning("예약 발송 날짜와 시간을 입력해 주세요.");
      return;
    }
    setConfirmOpen(true);
    setEstimateLoading(true);
    try {
      setExpectedRecipients(await adminAdapter.estimateAudience(draft));
    } catch {
      message.error("예상 발송 인원을 확인하지 못했습니다.");
      setConfirmOpen(false);
    } finally {
      setEstimateLoading(false);
    }
  };

  const submit = async () => {
    if (expectedRecipients === undefined) return;
    setSubmitLoading(true);
    try {
      const record = await adminAdapter.sendNotification(draft, expectedRecipients);
      onCreated(record);
      setConfirmOpen(false);
      setSuccess(record);
    } catch {
      message.error("알림을 처리하지 못했습니다. 입력 내용은 그대로 유지됩니다.");
    } finally {
      setSubmitLoading(false);
    }
  };

  const reset = () => {
    recipientRequest.current += 1;
    setDraft(INITIAL_DRAFT);
    setRecipientOptions([]);
    setRecipientLoading(false);
    setRecipientError("");
    setExpectedRecipients(undefined);
    setSuccess(undefined);
  };

  return (
    <>
      <div className="composer-grid">
        <Card className="content-card form-card">
          <div className="card-heading">
            <Title level={3}>알림 작성</Title>
            <Button type="text" size="small" disabled={!isDirty} onClick={reset}>초기화</Button>
          </div>

          <Form layout="vertical" requiredMark={false}>
            <Form.Item label="알림 제목" required extra={`${draft.title.length}/50`}>
              <Input
                value={draft.title}
                maxLength={50}
                placeholder="예: 8월 네컷 챌린지가 시작됐어요"
                onChange={(event) => setDraft({ ...draft, title: event.target.value })}
                aria-label="알림 제목"
              />
            </Form.Item>
            <Form.Item label="알림 내용" required extra={`${draft.content.length}/200`}>
              <Input.TextArea
                value={draft.content}
                maxLength={200}
                rows={5}
                placeholder="예: 이번 주말까지 8월 네컷 챌린지에 참여해 보세요."
                onChange={(event) => setDraft({ ...draft, content: event.target.value })}
                aria-label="알림 내용"
              />
            </Form.Item>
            <Form.Item label="클릭 시 이동 위치">
              <Input
                value={draft.destination}
                placeholder="예: /challenge/august 또는 https://..."
                onChange={(event) => setDraft({ ...draft, destination: event.target.value })}
                aria-label="클릭 시 이동 위치"
              />
            </Form.Item>

            <div className="form-section">
              <div className="form-section-heading">
                <Text strong>발송 대상</Text>
              </div>
              <Radio.Group
                className="audience-radio-group"
                value={draft.audience}
                onChange={(event) => {
                  const audience = event.target.value as NotificationAudience;
                  setDraft((current) => ({
                    ...current,
                    audience,
                    selectedRecipients: audience === "selected" ? current.selectedRecipients : [],
                  }));
                  if (audience === "selected" && recipientOptions.length === 0) void searchRecipients("");
                }}
                options={[
                  { label: "전체", value: "all" },
                  { label: "Android", value: "android" },
                  { label: "iOS", value: "ios" },
                  { label: "특정 사용자", value: "selected" },
                ]}
              />
            </div>

            {draft.audience === "selected" && (
              <Form.Item
                label="사용자 선택"
                required
                validateStatus={recipientError ? "error" : undefined}
                help={recipientError || undefined}
                extra={`${draft.selectedRecipients.length}명 선택`}
              >
                <Select
                  mode="multiple"
                  showSearch={{ filterOption: false, onSearch: searchRecipients }}
                  value={draft.selectedRecipients.map((recipient) => recipient.id)}
                  placeholder="닉네임 검색"
                  aria-label="닉네임으로 사용자 검색"
                  loading={recipientLoading}
                  maxTagCount="responsive"
                  maxTagTextLength={18}
                  onFocus={() => recipientOptions.length === 0 && void searchRecipients("")}
                  onChange={(ids: string[]) => setDraft((current) => ({
                    ...current,
                    selectedRecipients: ids
                      .map((id) => recipientChoices.find((recipient) => recipient.id === id))
                      .filter((recipient): recipient is NotificationRecipient => Boolean(recipient)),
                  }))}
                  notFoundContent={recipientLoading ? <Spin size="small" /> : "검색 결과가 없습니다."}
                  options={recipientChoices.map((recipient) => ({
                    value: recipient.id,
                    label: `${recipient.nickname} · ${recipient.handle} · ${recipient.platform}${recipient.canReceive ? "" : " · 수신 불가"}`,
                    disabled: !recipient.canReceive,
                  }))}
                />
              </Form.Item>
            )}

            <Form.Item label="발송 방식" required>
              <Radio.Group
                value={draft.delivery}
                onChange={(event) => setDraft({ ...draft, delivery: event.target.value })}
                optionType="button"
                buttonStyle="solid"
                options={[
                  { label: "즉시 발송", value: "now" },
                  { label: "예약 발송", value: "scheduled" },
                ]}
              />
            </Form.Item>
            {draft.delivery === "scheduled" && (
              <Form.Item label="예약 일시" required>
                <Input
                  type="datetime-local"
                  value={draft.scheduledAt}
                  onChange={(event) => setDraft({ ...draft, scheduledAt: event.target.value })}
                  aria-label="예약 일시"
                />
              </Form.Item>
            )}

            <Flex justify="flex-end" className="form-actions">
              <Button type="primary" onClick={openConfirmation}>
                {draft.delivery === "now" ? "보내기" : "예약하기"}
              </Button>
            </Flex>
          </Form>
        </Card>

      </div>

      <Modal
        open={confirmOpen}
        title={draft.delivery === "now" ? "알림을 보낼까요?" : "알림을 예약할까요?"}
        onCancel={() => !submitLoading && setConfirmOpen(false)}
        footer={[
          <Button key="cancel" disabled={submitLoading} onClick={() => setConfirmOpen(false)}>취소</Button>,
          <Button key="submit" type="primary" loading={submitLoading} disabled={estimateLoading || expectedRecipients === undefined} onClick={submit}>
            {draft.delivery === "now" ? "보내기" : "예약하기"}
          </Button>,
        ]}
      >
        {estimateLoading ? (
          <div className="modal-loading"><Spin /><Text>예상 발송 인원을 확인하고 있어요.</Text></div>
        ) : (
          <Descriptions column={1} bordered size="small">
            <Descriptions.Item label="제목">{draft.title}</Descriptions.Item>
            <Descriptions.Item label="내용">{draft.content}</Descriptions.Item>
            <Descriptions.Item label="이동 위치">{draft.destination || "입력하지 않음"}</Descriptions.Item>
            <Descriptions.Item label="발송 대상">{audienceLabel(draft.audience, draft.selectedRecipients)}</Descriptions.Item>
            {draft.audience === "selected" && (
              <Descriptions.Item label="선택 사용자">{draft.selectedRecipients.map((recipient) => recipient.nickname).join(", ")}</Descriptions.Item>
            )}
            <Descriptions.Item label="예상 인원"><strong>{expectedRecipients?.toLocaleString()}명</strong></Descriptions.Item>
            {draft.delivery === "scheduled" && <Descriptions.Item label="예약 일시">{formatSchedule(draft.scheduledAt)}</Descriptions.Item>}
          </Descriptions>
        )}
      </Modal>

      <Modal open={Boolean(success)} footer={null} closable={false} width={520}>
        {success && (
          <Result
            status="success"
            title={success.delivery === "now" ? "알림을 보냈습니다" : "알림을 예약했습니다"}
            subTitle={`${success.expectedRecipients.toLocaleString()}명에게 ${success.delivery === "now" ? "발송합니다." : `${formatSchedule(success.scheduledAt)}에 발송합니다.`}`}
            extra={[
              <Button key="new" onClick={reset}>새 알림 작성</Button>,
              <Button
                key="records"
                type="primary"
                onClick={() => {
                  setSuccess(undefined);
                  onShowRecords(success.delivery === "scheduled" ? "scheduled" : "history");
                }}
              >
                {success.delivery === "scheduled" ? "예약 중 보기" : "발송 이력 보기"}
              </Button>,
            ]}
          />
        )}
      </Modal>
    </>
  );
}

function NotificationHistory({ records, setRecords, onCompose, scope }: NotificationScreenProps & { onCompose: () => void; scope: NotificationListScope }) {
  const { message } = App.useApp();
  const [query, setQuery] = useState("");
  const [delivery, setDelivery] = useState<string>("all");
  const [status, setStatus] = useState<string>("all");
  const [detail, setDetail] = useState<NotificationRecord>();
  const [cancelTarget, setCancelTarget] = useState<NotificationRecord>();
  const [cancelLoading, setCancelLoading] = useState(false);

  const scopedRecords = useMemo(() => {
    const result = records.filter((record) => scope === "scheduled"
      ? record.status === "예약 대기"
      : record.status === "발송 완료" || record.status === "발송 실패");
    if (scope === "scheduled") {
      return [...result].sort((a, b) => (a.scheduledAt ?? "").localeCompare(b.scheduledAt ?? ""));
    }
    return result;
  }, [records, scope]);

  const filtered = useMemo(
    () => scopedRecords.filter((record) =>
      record.title.toLocaleLowerCase().includes(query.toLocaleLowerCase()) &&
      (delivery === "all" || record.delivery === delivery) &&
      (status === "all" || record.status === status)),
    [scopedRecords, query, delivery, status],
  );

  const cancelSchedule = async () => {
    if (!cancelTarget) return;
    setCancelLoading(true);
    try {
      const record = await adminAdapter.cancelNotification(cancelTarget.id);
      setRecords((current) => current.map((item) => item.id === record.id ? record : item));
      setDetail(undefined);
      setCancelTarget(undefined);
      message.success("예약 발송을 취소했습니다.");
    } catch {
      message.error("예약을 취소하지 못했습니다. 기존 예약 상태를 유지합니다.");
    } finally {
      setCancelLoading(false);
    }
  };

  const titleColumn: NonNullable<TableProps<NotificationRecord>["columns"]>[number] = {
    title: "알림",
    dataIndex: "title",
    render: (_, record) => (
      <button type="button" className="table-primary-link" onClick={() => setDetail(record)}>
        <strong>{record.title}</strong>
        <span>{record.destination || "이동 위치 없음"}</span>
      </button>
    ),
  };

  const scheduledColumns: TableProps<NotificationRecord>["columns"] = [
    titleColumn,
    { title: "발송 대상", width: 180, render: (_, record) => audienceLabel(record.audience, record.selectedRecipients) },
    { title: "예상 인원", width: 120, render: (_, record) => `${record.expectedRecipients.toLocaleString()}명` },
    { title: "예약 일시", width: 178, render: (_, record) => formatSchedule(record.scheduledAt) },
    {
      title: "작업",
      width: 150,
      render: (_, record) => (
        <Space size={4}>
          <Button type="link" size="small" onClick={() => setDetail(record)}>상세</Button>
          <Button type="link" danger size="small" onClick={() => setCancelTarget(record)}>예약 취소</Button>
        </Space>
      ),
    },
  ];

  const historyColumns: TableProps<NotificationRecord>["columns"] = [
    {
      ...titleColumn,
    },
    { title: "발송 대상", width: 180, render: (_, record) => audienceLabel(record.audience, record.selectedRecipients) },
    {
      title: "인원",
      width: 128,
      render: (_, record) => <span>{record.expectedRecipients.toLocaleString()} / {record.deliveredRecipients?.toLocaleString() ?? "—"}</span>,
    },
    { title: "방식", width: 100, render: (_, record) => deliveryLabel(record.delivery) },
    {
      title: "상태",
      dataIndex: "status",
      width: 112,
      render: (value: NotificationRecord["status"]) => <Tag className={`status-tag status-${value.replace(" ", "-")}`}>{value}</Tag>,
    },
    { title: "발송 일시", width: 168, render: (_, record) => record.sentAt ?? record.createdAt },
    {
      title: "작업",
      width: 150,
      render: (_, record) => (
        <Space size={4}>
          <Button type="link" size="small" onClick={() => setDetail(record)}>상세</Button>
        </Space>
      ),
    },
  ];

  const resetFilters = () => { setQuery(""); setDelivery("all"); setStatus("all"); };

  return (
    <>
      <Card className="content-card table-card">
        <div className={`toolbar notification-toolbar notification-toolbar-${scope}`}>
          <Input.Search value={query} onChange={(event) => setQuery(event.target.value)} placeholder="알림 제목 검색" aria-label="알림 제목 검색" allowClear />
          {scope === "history" && <Select aria-label="발송 방식 필터" value={delivery} onChange={setDelivery} options={[
            { label: "모든 발송 방식", value: "all" }, { label: "즉시 발송", value: "now" }, { label: "예약 발송", value: "scheduled" },
          ]} />}
          {scope === "history" && <Select aria-label="발송 상태 필터" value={status} onChange={setStatus} options={[
            { label: "모든 결과", value: "all" }, { label: "발송 완료", value: "발송 완료" }, { label: "발송 실패", value: "발송 실패" },
          ]} />}
          {(query || delivery !== "all" || status !== "all") && <Button onClick={resetFilters}>조건 초기화</Button>}
        </div>
        <div className="result-summary"><Text strong>{filtered.length}건</Text></div>
        {filtered.length ? (
          <Table
            rowKey="id"
            columns={scope === "scheduled" ? scheduledColumns : historyColumns}
            dataSource={filtered}
            scroll={{ x: scope === "scheduled" ? 760 : 980 }}
            pagination={{ pageSize: 5, showSizeChanger: false, showTotal: (total) => `총 ${total}건` }}
          />
        ) : (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={scopedRecords.length
              ? "검색 조건에 맞는 알림이 없습니다."
              : scope === "scheduled" ? "예약 중인 알림이 없습니다." : "발송 이력이 없습니다."}
          >
            {scopedRecords.length ? <Button onClick={resetFilters}>검색 조건 초기화</Button> : <Button type="primary" onClick={onCompose}>새 알림 작성</Button>}
          </Empty>
        )}
      </Card>

      <Modal
        open={Boolean(detail)}
        title={scope === "scheduled" ? "예약 상세" : "발송 상세"}
        width={680}
        onCancel={() => setDetail(undefined)}
        footer={scope === "scheduled" && detail?.status === "예약 대기" ? [
          <Button key="close" onClick={() => setDetail(undefined)}>닫기</Button>,
          <Button key="cancel" danger onClick={() => setCancelTarget(detail)}>예약 취소</Button>,
        ] : <Button onClick={() => setDetail(undefined)}>닫기</Button>}
      >
        {detail && <Descriptions column={1} bordered size="small">
          <Descriptions.Item label="알림 제목">{detail.title}</Descriptions.Item>
          <Descriptions.Item label="알림 내용">{detail.content}</Descriptions.Item>
          <Descriptions.Item label="이동 위치">{detail.destination || "입력하지 않음"}</Descriptions.Item>
          <Descriptions.Item label="발송 대상">{audienceLabel(detail.audience, detail.selectedRecipients)}</Descriptions.Item>
          {detail.audience === "selected" && (
            <Descriptions.Item label="선택 사용자">{detail.selectedRecipients.map((recipient) => recipient.nickname).join(", ")}</Descriptions.Item>
          )}
          <Descriptions.Item label="예상 / 실제 인원">{detail.expectedRecipients.toLocaleString()}명 / {detail.deliveredRecipients?.toLocaleString() ?? "—"}명</Descriptions.Item>
          <Descriptions.Item label="발송 방식">{deliveryLabel(detail.delivery)}</Descriptions.Item>
          <Descriptions.Item label="현재 상태"><Tag className={`status-tag status-${detail.status.replace(" ", "-")}`}>{detail.status}</Tag></Descriptions.Item>
          <Descriptions.Item label="예약 일시">{formatSchedule(detail.scheduledAt)}</Descriptions.Item>
          <Descriptions.Item label="발송 일시">{detail.sentAt ?? "—"}</Descriptions.Item>
          {detail.failureReason && <Descriptions.Item label="실패 사유">{detail.failureReason}</Descriptions.Item>}
        </Descriptions>}
      </Modal>

      <Modal
        open={Boolean(cancelTarget)}
        title="예약 발송을 취소할까요?"
        okText="예약 취소"
        okButtonProps={{ danger: true, loading: cancelLoading }}
        cancelText="취소하지 않기"
        onOk={cancelSchedule}
        onCancel={() => !cancelLoading && setCancelTarget(undefined)}
      >
        {cancelTarget && <Descriptions column={1} size="small">
          <Descriptions.Item label="알림 제목">{cancelTarget.title}</Descriptions.Item>
          <Descriptions.Item label="발송 대상">{audienceLabel(cancelTarget.audience, cancelTarget.selectedRecipients)}</Descriptions.Item>
          <Descriptions.Item label="예상 인원">{cancelTarget.expectedRecipients.toLocaleString()}명</Descriptions.Item>
          <Descriptions.Item label="예약 일시">{formatSchedule(cancelTarget.scheduledAt)}</Descriptions.Item>
        </Descriptions>}
      </Modal>
    </>
  );
}

function NotificationScreen(props: NotificationScreenProps) {
  const [tab, setTab] = useState<NotificationTabKey>("compose");
  const scheduledCount = props.records.filter((record) => record.status === "예약 대기").length;
  const historyCount = props.records.filter((record) => record.status === "발송 완료" || record.status === "발송 실패").length;

  const addRecord = (record: NotificationRecord) => {
    props.setRecords((current) => [record, ...current.filter((item) => item.id !== record.id)]);
  };

  return (
    <>
      <AdminPageHeader
        title={VIEW_META.notifications.title}
        action={tab === "compose" ? undefined : <Button type="primary" onClick={() => setTab("compose")}>새 알림 작성</Button>}
      />
      <Tabs activeKey={tab} onChange={(key) => setTab(key as NotificationTabKey)} className="page-tabs" items={[
        { key: "compose", label: "알림 작성", children: <NotificationComposer onCreated={addRecord} onShowRecords={setTab} /> },
        { key: "scheduled", label: <span>예약 중 <Badge count={scheduledCount} showZero color="#e3e4e8" /></span>, children: <NotificationHistory {...props} scope="scheduled" onCompose={() => setTab("compose")} /> },
        { key: "history", label: <span>발송 이력 <Badge count={historyCount} showZero color="#e3e4e8" /></span>, children: <NotificationHistory {...props} scope="history" onCompose={() => setTab("compose")} /> },
      ]} />
    </>
  );
}

function QrParsingScreen({ onBack }: { onBack: () => void }) {
  const [platform, setPlatform] = useState<"Android" | "iOS">("Android");
  const rules = mockQrParsingRules.filter((rule) => rule.platform === platform);
  const columns: TableProps<QrParsingRule>["columns"] = [
    { title: "브랜드", width: 150, render: (_, rule) => <div className="table-primary-link table-primary-static"><strong>{rule.brand}</strong><span>{rule.variant || rule.platform}</span></div> },
    { title: "획득 흐름", dataIndex: "acquisitionFlow", width: 180, render: (value) => <Tag color={value.includes("다운로드") ? "orange" : value.includes("WebView") ? "blue" : "green"}>{value}</Tag> },
    { title: "QR 진입 패턴", dataIndex: "entryPattern", width: 220 },
    { title: "파싱 로직", dataIndex: "extractionRule", width: 280 },
    { title: "이미지 식별 규칙", dataIndex: "imageRule", width: 340 },
    { title: "형식·결과", width: 160, render: (_, rule) => <div className="qr-result-copy"><strong>{rule.expectedFormat}</strong><span>{rule.resultType}</span></div> },
  ];
  return (
    <>
      <AdminPageHeader title={VIEW_META["qr-parsing"].title} action={<Button icon={<ArrowLeftOutlined />} onClick={onBack}>브랜드 관리로</Button>} />
      <Alert className="qr-parsing-note" type="info" showIcon title="브랜드별 QR 파싱·이미지 식별 규칙" description="앱 레포의 현재 구현을 기준으로 정리한 조회 화면입니다. Android는 WebView 진입 즉시 감지와 다운로드 선행 감지를 구분하고, iOS는 확인된 파싱 전략을 표시합니다." />
      <Card className="content-card qr-parsing-card">
        <Tabs activeKey={platform} onChange={(key) => setPlatform(key as "Android" | "iOS")} items={[{ key: "Android", label: "Android 파싱 로직" }, { key: "iOS", label: "iOS 파싱 로직" }]} />
        <div className="qr-parsing-summary"><Text strong>{platform} {rules.length}개 규칙</Text><Text type="secondary">이미지 식별 성공 시 결과: {platform === "Android" ? "imageUrl String" : "originalImage Data"}</Text></div>
        <Table rowKey="id" columns={columns} dataSource={rules} scroll={{ x: 1320 }} pagination={false} />
      </Card>
      <Card className="content-card qr-parsing-legend"><Title level={4}>화이트리스트 관리에 필요한 값</Title><Space wrap>{["QR 진입 호스트·경로", "획득 흐름", "이미지 호스트·경로", "확장자·형식", "파싱 규칙", "실패 시 대체 흐름"].map((item) => <Tag key={item}>{item}</Tag>)}</Space><Paragraph type="secondary">현재 화면은 조회용 목 데이터입니다. API 연결 시 브랜드 지원 여부만이 아니라 위 규칙 단위를 어댑터에서 변환해야 합니다.</Paragraph></Card>
    </>
  );
}

const normalizeDictionaryTerm = (value: string) => value.trim().toLocaleLowerCase().replace(/\s+/g, "");

const EMPTY_DICTIONARY_DRAFT: DictionaryDraft = { canonicalTerm: "", allowedTerms: [] };

function DictionaryScreen({ dictionaries, setDictionaries }: { dictionaries: DictionaryRecord[]; setDictionaries: React.Dispatch<React.SetStateAction<DictionaryRecord[]>> }) {
  const { message, modal } = App.useApp();
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<DictionaryRecord | "new">();
  const [draft, setDraft] = useState<DictionaryDraft>();
  const [saving, setSaving] = useState(false);
  const [highlighted, setHighlighted] = useState<string>();
  const originalDraft = editing === "new" ? EMPTY_DICTIONARY_DRAFT : editing ? { canonicalTerm: editing.canonicalTerm, allowedTerms: editing.allowedTerms } : undefined;
  const dirty = Boolean(draft && originalDraft && JSON.stringify(draft) !== JSON.stringify(originalDraft));
  const filtered = useMemo(() => {
    const normalizedQuery = normalizeDictionaryTerm(query);
    return dictionaries
      .filter((entry) => !normalizedQuery || [entry.canonicalTerm, ...entry.allowedTerms].some((term) => normalizeDictionaryTerm(term).includes(normalizedQuery)))
      .sort((a, b) => a.canonicalTerm.localeCompare(b.canonicalTerm, "ko"));
  }, [dictionaries, query]);

  const openCreate = () => { setEditing("new"); setDraft({ ...EMPTY_DICTIONARY_DRAFT }); };
  const openEditor = (entry: DictionaryRecord) => { setEditing(entry); setDraft({ canonicalTerm: entry.canonicalTerm, allowedTerms: [...entry.allowedTerms] }); };
  const closeEditor = () => {
    if (!dirty) { setEditing(undefined); setDraft(undefined); return; }
    modal.confirm({ title: "변경 내용을 버릴까요?", content: "저장하지 않은 사전 항목은 사라집니다.", okText: "변경 내용 버리기", cancelText: "계속 수정", onOk: () => { setEditing(undefined); setDraft(undefined); } });
  };
  const save = async () => {
    if (!editing || !draft) return;
    const canonicalTerm = draft.canonicalTerm.trim();
    const allowedTerms = [...new Set(draft.allowedTerms.map((term) => term.trim()).filter(Boolean))].filter((term) => normalizeDictionaryTerm(term) !== normalizeDictionaryTerm(canonicalTerm));
    if (!canonicalTerm) { message.warning("원 단어를 입력해 주세요."); return; }
    if (dictionaries.some((entry) => entry.id !== (editing === "new" ? undefined : editing.id) && normalizeDictionaryTerm(entry.canonicalTerm) === normalizeDictionaryTerm(canonicalTerm))) {
      message.warning("같은 원 단어가 이미 등록되어 있습니다.");
      return;
    }
    setSaving(true);
    try {
      const record = await adminAdapter.saveDictionary({ canonicalTerm, allowedTerms }, editing === "new" ? undefined : editing.id);
      setDictionaries((current) => editing === "new" ? [record, ...current] : current.map((item) => item.id === record.id ? record : item));
      setEditing(undefined);
      setDraft(undefined);
      setHighlighted(record.id);
      message.success(editing === "new" ? "사전 항목을 추가했습니다." : "사전 항목을 수정했습니다.");
    } catch {
      message.error("사전 항목 저장에 실패했습니다. 입력 내용은 그대로 유지됩니다.");
    } finally { setSaving(false); }
  };
  const columns: TableProps<DictionaryRecord>["columns"] = [
    { title: "원 단어", dataIndex: "canonicalTerm", width: 190, render: (value) => <Text strong>{value}</Text> },
    { title: "허용 단어", render: (_, entry) => entry.allowedTerms.length ? <Space size={[4, 4]} wrap>{entry.allowedTerms.map((term) => <Tag key={term}>{term}</Tag>)}</Space> : <Text type="secondary">등록된 허용 단어 없음</Text> },
    { title: "허용 단어 수", width: 110, align: "center", render: (_, entry) => entry.allowedTerms.length },
    { title: "최근 수정일", dataIndex: "updatedAt", width: 130, responsive: ["lg"] },
    { title: "작업", width: 90, render: (_, entry) => <Button type="link" size="small" onClick={() => openEditor(entry)}>수정</Button> },
  ];

  return (
    <>
      <AdminPageHeader title={VIEW_META.dictionary.title} action={<Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>사전 항목 추가</Button>} />
      {highlighted && <Alert className="success-banner" type="success" showIcon closable={{ onClose: () => setHighlighted(undefined) }} title="변경한 사전 항목을 목록에 반영했습니다." />}
      <Card className="content-card table-card">
        <div className="brand-search-bar"><Input.Search value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} placeholder="원 단어 또는 허용 단어 검색" allowClear aria-label="사전 검색" /></div>
        <div className="result-summary"><Text strong>{filtered.length}개 사전 항목</Text></div>
        {filtered.length ? <Table rowKey="id" rowClassName={(entry) => entry.id === highlighted ? "highlight-row" : ""} columns={columns} dataSource={filtered} scroll={{ x: 720 }} pagination={{ current: page, pageSize: 30, responsive: true, showLessItems: true, showSizeChanger: false, showTotal: (total) => `총 ${total}개`, onChange: setPage }} /> : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={dictionaries.length ? "검색 조건에 맞는 사전 항목이 없습니다." : "등록된 사전 항목이 없습니다."}>{dictionaries.length ? <Button onClick={() => setQuery("")}>검색어 초기화</Button> : <Button type="primary" onClick={openCreate}>첫 사전 항목 추가</Button>}</Empty>}
      </Card>
      <Modal open={Boolean(editing && draft)} title={editing === "new" ? "사전 항목 추가" : "사전 항목 수정"} okText={editing === "new" ? "추가" : "저장"} cancelText="취소" confirmLoading={saving} onOk={save} onCancel={closeEditor}>
        {draft && <Form layout="vertical" requiredMark={false}>
          <Form.Item label="원 단어" required><Input value={draft.canonicalTerm} placeholder="예: 인생네컷" onChange={(event) => setDraft({ ...draft, canonicalTerm: event.target.value })} /></Form.Item>
          <Form.Item label="허용 단어"><Input.TextArea value={draft.allowedTerms.join("\n")} rows={6} placeholder={"인생 네컷\n인샹네컷"} onChange={(event) => setDraft({ ...draft, allowedTerms: event.target.value.split(/\n/).map((term) => term.trim()).filter(Boolean) })} /></Form.Item>
        </Form>}
      </Modal>
    </>
  );
}

function AdminWorkspace() {
  const [view, setView] = useState<ViewKey>("notifications");
  const [data, setData] = useState<AdminSnapshot>(EMPTY_SNAPSHOT);
  const [loadMode, setLoadMode] = useState<LoadMode>("success");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const analytics = useAnalyticsMetrics(view === "analytics");

  const load = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const params = new URLSearchParams(window.location.search);
      const stateParam = params.get("state");
      const mode: LoadMode = stateParam === "empty" || stateParam === "error" ? stateParam : "success";
      setLoadMode(mode);
      setData(await adminAdapter.load(mode));
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const syncFromUrl = () => {
      const value = new URLSearchParams(window.location.search).get("view") as ViewKey | null;
      if (value && value in VIEW_META) setView(value);
    };
    window.addEventListener("popstate", syncFromUrl);
    const initialLoad = window.setTimeout(() => {
      syncFromUrl();
      void load();
    }, 0);
    return () => {
      window.clearTimeout(initialLoad);
      window.removeEventListener("popstate", syncFromUrl);
    };
  }, [load]);

  useEffect(() => {
    document.title = `${VIEW_META[view].title} — Neki Admin`;
  }, [view]);

  const navigate = (next: ViewKey) => {
    setView(next);
    const url = new URL(window.location.href);
    url.searchParams.set("view", next);
    window.history.pushState({}, "", url);
  };

  return (
    <Layout className="admin-shell">
      <Sider width={248} className="admin-sider" theme="light">
        <button className="brand" type="button" onClick={() => navigate("dashboard")} aria-label="Neki Admin 대시보드">
          <span className="brand-mark">N</span>
          <span className="brand-name">Neki</span>
          <span className="brand-product">Admin</span>
        </button>
        <Menu mode="inline" selectedKeys={[view]} items={menuItems} onClick={({ key }) => navigate(key as ViewKey)} className="side-menu" />
        <div className="sider-footer">
          <LogoutButton />
        </div>
      </Sider>
      <Layout>
        <Header className="admin-header">
          <Flex align="center" gap={12} className="header-actions">
            <AdminProfile />
          </Flex>
        </Header>
        <nav className="mobile-nav" aria-label="관리 화면 이동">
          {mobileNavItems.map((item) => (
            <button
              key={item.key}
              type="button"
              className={view === item.key ? "selected" : ""}
              aria-current={view === item.key ? "page" : undefined}
              onClick={() => navigate(item.key)}
            >
              {item.label}
            </button>
          ))}
        </nav>
        <Content className="admin-content">
          {view === "dashboard" ? <OverviewScreen mode={loadMode} /> : view === "brand-news" ? <BrandNewsScreen /> : view === "instagram" ? <InstagramMetricsScreen /> : view === "key-metrics" ? <KeyMetricsScreen /> : view === "changelog" ? <ChangelogScreen /> : view === "stores" ? <ManualBoothScreen /> : view === "brands" ? <BrandScreen onOpenQrParsing={() => navigate("qr-parsing")} /> : view === "poses" ? <PoseScreen /> : view === "qr-parsing" ? <QrParsingScreen onBack={() => navigate("brands")} /> : loading ? <LoadingPanel label="운영 데이터를 불러오고 있어요" /> : error ? <ErrorPanel onRetry={load} /> : (
            <>
              {view === "notifications" && <NotificationScreen records={data.notifications} setRecords={(update) => setData((current) => ({ ...current, notifications: typeof update === "function" ? update(current.notifications) : update }))} />}
              {view === "dictionary" && <DictionaryScreen dictionaries={data.dictionaries} setDictionaries={(update) => setData((current) => ({ ...current, dictionaries: typeof update === "function" ? update(current.dictionaries) : update }))} />}
              {view === "analytics" && <AnalyticsScreen events={data.analyticsEvents} metrics={analytics.metrics} granularity={analytics.granularity} range={analytics.range} refreshing={analytics.refreshing} cooldownRemaining={analytics.cooldownRemaining} refreshError={analytics.refreshError} onRefresh={analytics.refresh} onGranularityChange={analytics.setGranularity} onRangeChange={analytics.setRange} />}
            </>
          )}
        </Content>
      </Layout>
    </Layout>
  );
}

export default function AdminApp({ user }: { user: AdminUser | null }) {
  return (
    <ConfigProvider locale={koKR} theme={{
      token: {
        colorPrimary: "#f55243",
        colorInfo: "#1677ff",
        colorSuccess: "#2f9e64",
        colorWarning: "#d99119",
        colorError: "#d84a3d",
        colorText: "#202227",
        colorTextSecondary: "#6f7382",
        colorBorder: "#e3e4e8",
        colorBgLayout: "#f7f8f8",
        borderRadius: 10,
        borderRadiusLG: 16,
        controlHeight: 40,
        fontFamily: "Pretendard, -apple-system, BlinkMacSystemFont, sans-serif",
      },
      components: {
        Button: { controlHeight: 40, fontWeight: 650 },
        Card: { bodyPadding: 24 },
        Menu: { itemBorderRadius: 10, itemHeight: 44 },
        Segmented: {
          itemActiveBg: "#ffe4df",
          itemColor: "#5c606d",
          itemHoverBg: "#ffe4df",
          itemHoverColor: "#9f251c",
          itemSelectedBg: "#ffffff",
          itemSelectedColor: "#9f251c",
          trackBg: "#fff4f2",
          trackPadding: 4,
        },
        Table: { headerBg: "#f7f8f8", headerColor: "#686d7b", cellPaddingBlock: 15 },
        Form: { itemMarginBottom: 22 },
        Modal: { titleFontSize: 18 },
      },
    }}>
      <App><AdminSessionBoundary user={user}><AdminWorkspace /></AdminSessionBoundary></App>
    </ConfigProvider>
  );
}
