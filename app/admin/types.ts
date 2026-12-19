export type LoadMode = "success" | "empty" | "error";

/**
 * 대시보드가 사용하는 화면 전용 조회 모델입니다.
 * 실제 분석 API의 필드명과 enum은 adapter에서 이 모델로 변환합니다.
 */
export type DashboardGranularity = "day" | "week" | "month" | "range";
export type DashboardMetricKey = "dau" | "wau" | "mau";

export type DashboardMetricsQuery = {
  granularity: DashboardGranularity;
  anchorDate: string;
  rangeStartDate?: string;
  rangeEndDate?: string;
};

export type DashboardMetricValue = {
  value: number;
  startDate: string;
  endDate: string;
};

export type DashboardTrendPoint = {
  date: string;
  label: string;
  activeUsers: number;
  totalUsers: number | null;
  androidUsers: number | null;
  iosUsers: number | null;
};

export type DashboardMetrics = {
  hasData: boolean;
  asOfDate: string;
  updatedAt: string;
  activeUsers: {
    dau: DashboardMetricValue;
    wau: DashboardMetricValue;
    mau: DashboardMetricValue;
  };
  totalUsers: number | null;
  androidUsers: number | null;
  iosUsers: number | null;
  trend: DashboardTrendPoint[];
  metricTrends: Record<DashboardMetricKey, DashboardTrendPoint[]>;
};

export type NotificationAudience = "all" | "android" | "ios" | "selected";
export type NotificationDelivery = "now" | "scheduled";
export type NotificationStatus = "예약 대기" | "발송 완료" | "발송 실패" | "취소";

/**
 * 닉네임 검색 결과를 화면에 표시하기 위한 UI 모델입니다.
 * 실제 사용자 조회 응답은 adapter에서 이 형태로 변환합니다.
 */
export type NotificationRecipient = {
  id: string;
  nickname: string;
  handle: string;
  platform: "Android" | "iOS";
  canReceive: boolean;
};

export type NotificationDraft = {
  title: string;
  content: string;
  destination: string;
  audience: NotificationAudience;
  selectedRecipients: NotificationRecipient[];
  delivery: NotificationDelivery;
  scheduledAt?: string;
};

export type NotificationRecord = NotificationDraft & {
  id: string;
  expectedRecipients: number;
  deliveredRecipients?: number;
  status: NotificationStatus;
  createdAt: string;
  sentAt?: string;
  failureReason?: string;
};

/** 검색어 별칭을 원 단어로 정규화하기 위한 화면 전용 사전 모델입니다. */
export type DictionaryRecord = {
  id: string;
  canonicalTerm: string;
  allowedTerms: string[];
  updatedAt: string;
};

export type DictionaryDraft = Omit<DictionaryRecord, "id" | "updatedAt">;

export type AnalyticsEventParameter = {
  name: string;
  description: string;
  optional?: boolean;
  values?: string;
};

export type AnalyticsEventRecord = {
  id: string;
  name: string;
  area: string;
  screen: string;
  platform: "Android" | "iOS" | "공통";
  trigger: string;
  parameters: AnalyticsEventParameter[];
  description: string;
  sourceFile: string;
};

export type AnalyticsEventMetric = {
  name: string;
  total: number;
  uniques?: number;
  pctDau?: number;
};

export type AnalyticsGranularity = "day" | "week" | "month";

export type AnalyticsMetricsQuery = {
  granularity: AnalyticsGranularity;
  startDate: string;
  endDate: string;
  refresh?: boolean;
};

export type AnalyticsActiveUserPoint = {
  date: string;
  value: number;
};

export type AnalyticsRefreshResult = {
  source: "amplitude";
  granularity: AnalyticsGranularity;
  fetchedAt: string;
  periodStart: string;
  periodEnd: string;
  events: AnalyticsEventMetric[];
  activeUsers: AnalyticsActiveUserPoint[];
};

export type QrParsingRule = {
  id: string;
  platform: "Android" | "iOS";
  brand: string;
  variant?: string;
  acquisitionFlow: string;
  entryPattern: string;
  extractionRule: string;
  imageRule: string;
  expectedFormat: string;
  resultType: string;
  notes?: string;
};

export type AdminSnapshot = {
  notifications: NotificationRecord[];
  dictionaries: DictionaryRecord[];
  analyticsEvents: AnalyticsEventRecord[];
};

/**
 * 화면이 의존하는 유일한 데이터 계약입니다.
 * 실제 API가 준비되면 이 계약을 구현하는 adapter만 추가하고 화면 코드는 유지합니다.
 */
export interface AdminAdapter {
  load(mode?: LoadMode): Promise<AdminSnapshot>;
  getDashboardMetrics(query: DashboardMetricsQuery, mode?: LoadMode): Promise<DashboardMetrics>;
  searchNotificationRecipients(query: string): Promise<NotificationRecipient[]>;
  estimateAudience(draft: NotificationDraft): Promise<number>;
  sendNotification(draft: NotificationDraft, expectedRecipients: number): Promise<NotificationRecord>;
  cancelNotification(id: string): Promise<NotificationRecord>;
  saveDictionary(draft: DictionaryDraft, id?: string): Promise<DictionaryRecord>;
  refreshAnalytics(query: AnalyticsMetricsQuery): Promise<AnalyticsRefreshResult>;
}
export type BrandNewsPostFailure = {
  url: string;
  stage: string;
  code: string;
  attempts: number;
  lastAttemptAt: string;
  nextAttemptAt: string | null;
  status: "retry-pending" | "needs-review";
};

export type BrandNewsSource = {
  key: string;
  brandId: string;
  brandName: string;
  url: string;
  status: "ok" | "cached" | "partial" | "error" | "deferred" | "pending";
  recordCount: number;
  lastAttemptAt: string | null;
  lastSuccessAt: string | null;
  nextAttemptAt: string | null;
  failureCode: string | null;
  failedPosts: BrandNewsPostFailure[];
};

export type BrandNewsRecord = {
  id: string;
  brandId: string;
  brandName: string;
  title: string;
  imageUrls: string[];
  excerpt: string | null;
  category: "collaboration" | "frame" | "event" | "partnership" | "news";
  publishedOn: string | null;
  startsOn: string | null;
  endsOn: string | null;
  url: string;
  observedAt: string | null;
  reviewStatus: "pending" | "approved" | "rejected";
  warnings: string[];
};

export type BrandNewsSnapshot = {
  schemaVersion: 1;
  generatedAt: string;
  sources: BrandNewsSource[];
  records: BrandNewsRecord[];
};

export type BrandNewsResponse = {
  snapshot: BrandNewsSnapshot;
  fetchedAt: string;
  stale: boolean;
};

export type AdminUser = { name: string; email: string };

export type InstagramMetricValue = number | null;

export type InstagramPostMetric = {
  id: string;
  title: string;
  mediaType: "게시물" | "릴스" | "캐러셀";
  thumbnailUrl: string | null;
  permalink: string | null;
  publishedAt: string;
  views: InstagramMetricValue;
  comments: InstagramMetricValue;
  shares: InstagramMetricValue;
  saves: InstagramMetricValue;
  reach: InstagramMetricValue;
  profileVisits: InstagramMetricValue;
};

export type InstagramMetricsSnapshot = {
  source: "instagram";
  username: string;
  startDate: string;
  endDate: string;
  fetchedAt: string;
  followers: InstagramMetricValue;
  reach: InstagramMetricValue;
  likes: InstagramMetricValue;
  views: InstagramMetricValue;
  trend: Array<{ date: string; reach: InstagramMetricValue; periodEndsAt: string }>;
  posts: InstagramPostMetric[];
  nextCursor: string | null;
  warnings: string[];
  storage?: { readFrom: "meta" | "file"; savedAt: string | null };
};

export type InstagramMediaAsset = {
  id: string;
  type: "image" | "video";
  url: string | null;
  thumbnailUrl: string | null;
};

export type InstagramMediaDetail = {
  id: string;
  username: string;
  caption: string;
  permalink: string | null;
  publishedAt: string;
  likes: InstagramMetricValue;
  comments: InstagramMetricValue;
  assets: InstagramMediaAsset[];
  warnings: string[];
};

export type InstagramStoryMetric = {
  id: string;
  title: string;
  thumbnailUrl: string | null;
  publishedAt: string;
  expiresAt: string;
  views: InstagramMetricValue;
  reach: InstagramMetricValue;
  replies: InstagramMetricValue;
  shares: InstagramMetricValue;
};

export type InstagramStoriesSnapshot = {
  username: string;
  fetchedAt: string;
  stories: InstagramStoryMetric[];
  nextCursor: string | null;
  warnings: string[];
};

// 핵심 지표: 서버가 Amplitude에서 받아 계산까지 끝낸 스냅샷
export type KeyMetricsTab = "map" | "pose" | "archiving";
export type KeyMetricsUnit = "day" | "week" | "month";
export type KeyMetricsSeriesKey =
  | "active" | "installs" | "map_view" | "pose_view" | "archiving_view"
  | "booth_select" | "pose_detail_click" | "photo_upload"
  | "search_view" | "search_result" | "search_pick";
export type KeyMetricsPeriod = { period: string; partial: boolean; values: Record<KeyMetricsSeriesKey, number> };
export type KeyMetricsLabelValue = { label: string; value: number };
export type KeyMetricsFunnel = { tab: KeyMetricsTab; steps: Array<{ step: string; users: number; pctFirst: number }> };
export type KeyMetricsRetention = { tab: KeyMetricsTab; startUsers: number; rows: Array<{ n: number; retained: number; pct: number }> };

export type KeyMetricsGoalSide = { value: number | null; num: number | null; den: number };
export type KeyMetricsGoal = {
  label: string;
  why: string;
  format: "rate" | "avg" | "time";
  better: "up" | "down";
  target: number | null;
  unit: "명" | "회";
  before: KeyMetricsGoalSide;
  after: KeyMetricsGoalSide;
  weeks: Array<{ period: string; partial: boolean; value: number | null }>;
};
export type KeyMetricsRelease = {
  date: string;
  name: string;
  note: string;
  before: [string, string];
  after: [string, string];
  goals: KeyMetricsGoal[];
  unmeasured: string[];
};

export type KeyMetricsSnapshot = {
  syncedAt: string;
  today: string;
  last30: [string, string];
  series: Record<KeyMetricsUnit, KeyMetricsPeriod[]>;
  funnels: KeyMetricsFunnel[];
  retention: Record<"week" | "month", KeyMetricsRetention[]>;
  searchDaily: Array<{ period: string; matched: number; unmatched: number }>;
  brands: KeyMetricsLabelValue[];
  people: KeyMetricsLabelValue[];
  failedQueries: KeyMetricsLabelValue[];
  search30: { matched: number; unmatched: number };
  hourly: Array<{ dow: number; hour: number; avg: number }>;
  platforms: KeyMetricsLabelValue[];
  releaseMarkers: Array<{ date: string; name: string }>;
  releases: KeyMetricsRelease[];
};

export type KeyMetricsStatus = {
  data: KeyMetricsSnapshot | null;
  syncing: boolean;
  lastError: string | null;
  cooldownRemaining: number;
};
