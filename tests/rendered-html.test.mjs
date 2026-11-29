import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import test from "node:test";
import { startTestServer, fetchWithTestSession as fetch } from "./server-test-helper.mjs";

const templateRoot = new URL("../", import.meta.url);
let testServer;

test.before(async () => {
  testServer = await startTestServer();
});

test.after(async () => testServer?.stop());

const render = () => fetch(testServer.baseUrl, { headers: { accept: "text/html" } });

test("server-renders the Neki Admin operations shell and loading state", async () => {
  const response = await render();
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/i);

  const html = await response.text();
  assert.match(html, /<title>Neki Admin<\/title>/i);
  assert.match(html, /<meta name="description" content="네키 서비스의 지표, 알림, 브랜드, 부스와 콘텐츠를 관리하는 운영자 페이지"/);
  assert.match(html, /<meta property="og:title" content="Neki Admin"/);
  assert.match(html, /<meta property="og:description" content="네키 서비스의 지표, 알림, 브랜드, 부스와 콘텐츠를 관리하는 운영자 페이지"/);
  assert.match(html, /<meta property="og:image" content="http:\/\/127\.0\.0\.1:\d+\/og\.png"/);
  assert.match(html, /<meta name="robots" content="noindex, nofollow"/);
  assert.match(html, /<link rel="icon" href="\/icon\.png\?/);
  assert.match(html, /<link rel="apple-touch-icon" href="\/apple-icon\.png\?/);
  assert.match(html, /수동 알림/);
  assert.match(html, /부스 관리/);
  assert.match(html, /브랜드 관리/);
  assert.doesNotMatch(html, /브랜드 지원 관리/);
  assert.doesNotMatch(html, /미지원 브랜드 관리/);
  assert.match(html, /포즈 관리/);
  assert.match(html, /Instagram 지표/);
  assert.doesNotMatch(html, /모임통장/);
  assert.match(html, /운영 데이터를 불러오고 있어요/);
  assert.doesNotMatch(html, /빠른 실행|운영 알림/);
  assert.doesNotMatch(html, /codex-preview|Your site is taking shape|Building your site/);
});

test("keeps the Neki design foundation and API adapter boundary explicit", async () => {
  const [page, adminApp, adapterEntry, apiAdapter, amplitudeRoute, dashboardRoute, amplitudeClient, metricsServer, dashboardServer, mockAdapter, mockData, types, css, layout, packageJson, mockAnalytics, nextConfig, dockerfile] = await Promise.all([
    readFile(new URL("../app/page.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/admin/AdminApp.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/admin/admin-adapter.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/admin/api-admin-adapter.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/api/amplitude/metrics/route.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/api/amplitude/dashboard/route.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/api/amplitude/amplitude-client.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/api/amplitude/metrics/amplitude-metrics-server.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/api/amplitude/dashboard/amplitude-dashboard-server.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/admin/mock-admin-adapter.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/admin/mock-admin-data.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/admin/types.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/globals.css", import.meta.url), "utf8"),
    readFile(new URL("../app/layout.tsx", import.meta.url), "utf8"),
    readFile(new URL("../package.json", import.meta.url), "utf8"),
    readFile(new URL("../app/admin/mock-analytics-events.ts", import.meta.url), "utf8"),
    readFile(new URL("../next.config.ts", import.meta.url), "utf8"),
    readFile(new URL("../Dockerfile", import.meta.url), "utf8"),
  ]);
  const [localStorageSource, analyticsScreen, analyticsHook, analyticsExportHook, analyticsModel, analyticsExportRoute, analyticsExportServer, changelogScreen, changelogModel, adminPageHeader, instagramIndex, instagramScreen, instagramModel] = await Promise.all([
    readFile(new URL("../app/admin/local-admin-storage.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/admin/features/analytics/ui/AnalyticsScreen.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/admin/features/analytics/model/useAnalyticsMetrics.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/admin/features/analytics/model/useAnalyticsExport.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/admin/features/analytics/model/analytics.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/api/amplitude/metrics/export/route.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/api/amplitude/metrics/amplitude-metrics-export.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/admin/features/changelog/ui/ChangelogScreen.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/admin/features/changelog/model/changelog.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/admin/shared/ui/AdminPageHeader.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/admin/features/instagram/index.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/admin/features/instagram/ui/InstagramMetricsScreen.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/admin/features/instagram/model/instagram-metrics.ts", import.meta.url), "utf8"),
  ]);

  assert.match(page, /AdminApp/);
  assert.match(adminApp, /from "antd"/);
  assert.match(adminApp, /colorPrimary:\s*"#f55243"/);
  assert.match(adminApp, /notifications: \{ title: "수동 알림" \}/);
  assert.match(adminApp, /예약 발송을 취소할까요/);
  assert.match(adminApp, /className="audience-radio-group"/);
  assert.match(adminApp, /\{ label: "특정 사용자", value: "selected" \}/);
  assert.match(adminApp, /placeholder="닉네임 검색"/);
  assert.match(adminApp, /type="text" size="small" disabled=\{!isDirty\} onClick=\{reset\}>초기화/);
  assert.match(adminApp, /draft\.delivery === "now" \? "보내기" : "예약하기"/);
  assert.doesNotMatch(adminApp, /발송 내용 확인|예약 내용 확인|choice-card/);
  assert.match(adminApp, /type NotificationTabKey = "compose" \| "scheduled" \| "history"/);
  assert.match(adminApp, /record\.status === "예약 대기"/);
  assert.match(adminApp, /record\.status === "발송 완료" \|\| record\.status === "발송 실패"/);
  assert.match(adminApp, /key: "scheduled"[\s\S]*key: "history"/);
  assert.match(adminApp, /brands: \{ title: "브랜드 관리" \}/);
  assert.match(adminApp, /key: "brands", label: "브랜드 관리"/);
  assert.match(adminApp, /dictionary: \{ title: "사전 관리" \}/);
  assert.match(adminApp, /key: "dictionary", label: "사전 관리"/);
  assert.match(adminApp, /analytics: \{ title: "Amplitude 지표" \}/);
  assert.match(adminApp, /key: "analytics", label: "Amplitude 지표"/);
  assert.match(adminApp, /key: "changelog", label: "변경 로그"/);
  assert.match(adminApp, /from "\.\/features\/changelog"/);
  assert.match(adminApp, /view === "changelog" \? <ChangelogScreen \/>/);
  assert.match(changelogScreen, /<AdminPageHeader title="변경 로그" \/>/);
  assert.match(changelogScreen, /<Timeline/);
  assert.match(changelogModel, /version: "v2"/);
  assert.match(changelogModel, /status: "다음 버전"/);
  assert.match(changelogModel, /Amplitude 지표 CSV·JSON 다운로드/);
  assert.match(changelogModel, /Instagram 지표 대시보드/);
  assert.match(changelogModel, /version: "v1"/);
  assert.match(adminApp, /from "\.\/features\/analytics"/);
  assert.match(adminApp, /from "\.\/features\/instagram"/);
  assert.match(adminApp, /instagram: \{ title: "Instagram 지표" \}/);
  assert.match(adminApp, /key: "instagram", label: "Instagram 지표"/);
  assert.match(adminApp, /view === "instagram" \? <InstagramMetricsScreen \/>/);
  assert.match(adminApp, /document\.title = `\$\{VIEW_META\[view\]\.title\} — Neki Admin`/);
  assert.match(instagramIndex, /export \{ InstagramMetricsScreen \}/);
  assert.match(instagramScreen, /<AdminPageHeader title="Instagram 지표" action=/);
  assert.match(instagramScreen, /팔로워 수/);
  assert.match(instagramScreen, /총 좋아요수/);
  assert.match(instagramScreen, /총 조회수/);
  assert.match(instagramScreen, /일별 도달 추이/);
  assert.match(instagramScreen, /게시물별 성과/);
  assert.match(instagramScreen, /title: "댓글"/);
  assert.match(instagramScreen, /title: "공유"/);
  assert.match(instagramScreen, /title: "저장"/);
  assert.match(instagramScreen, /title: "프로필 방문"/);
  assert.match(instagramScreen, /<DatePicker\.RangePicker/);
  assert.match(instagramScreen, /pagination=\{false\}/);
  assert.match(instagramModel, /INSTAGRAM_RANGE_OPTIONS/);
  assert.doesNotMatch(instagramModel, /getMockInstagramMetrics|postSeeds|Math\.sin/);
  assert.match(instagramScreen, /useInstagramMetrics/);
  assert.match(instagramScreen, /전체 게시물 · 누적 성과/);
  assert.match(instagramScreen, /<Tabs activeKey=\{contentTab\}/);
  assert.match(instagramScreen, /<InstagramStoriesPanel onSelect=\{setSelectedMedia\}/);
  assert.match(instagramScreen, /<InstagramMediaDialog id=\{selectedMedia\}/);
  assert.doesNotMatch(instagramScreen, /href=\{post\.permalink\}/);
  assert.match(instagramScreen, /저장 데이터/);
  assert.doesNotMatch(adminApp, /function AnalyticsScreen/);
  assert.match(analyticsScreen, /const \[paginationEnabled, setPaginationEnabled\] = useState\(false\)/);
  assert.match(analyticsScreen, /aria-label="페이지네이션"/);
  assert.match(analyticsScreen, /pagination=\{paginationEnabled \? \{ pageSize: 10,[\s\S]*\} : false\}/);
  assert.match(analyticsScreen, /DatePicker\.RangePicker[\s\S]*aria-label="지표 조회 기간"/);
  assert.match(analyticsScreen, /그룹별 보기[\s\S]*ANALYTICS_GROUP_OPTIONS[\s\S]*aria-label="이벤트 그룹 필터"/);
  assert.match(analyticsScreen, /const \[group, setGroup\] = useState<AnalyticsGroup>\("all"\)/);
  assert.match(analyticsScreen, /event\.area === ANALYTICS_GROUP_AREAS\[group\]/);
  assert.match(analyticsScreen, /title: "기능 영역"[\s\S]*sorter: \(a, b\) => a\.area\.localeCompare/);
  assert.match(analyticsScreen, /title: "선택 기간 발생"[\s\S]*sorter: \(a, b\) => \(metricByName\.get\(a\.name\)\?\.total/);
  assert.match(analyticsScreen, /title: "고유 사용자"[\s\S]*sorter: \(a, b\) => \(metricByName\.get\(a\.name\)\?\.uniques/);
  assert.doesNotMatch(adminApp, /group-account|모임통장/);
  assert.doesNotMatch(adminApp, /<span>\{record\.platform\} · \{record\.sourceFile\}<\/span>/);
  assert.match(analyticsScreen, /<Title level=\{3\}>Amplitude 지표<\/Title>/);
  assert.doesNotMatch(analyticsScreen, /GA4/);
  assert.doesNotMatch(analyticsScreen, /이벤트명을 누르면 상세 정보를 볼 수 있습니다/);
  assert.match(analyticsModel, /ANALYTICS_REFRESH_COOLDOWN_MS = 30_000/);
  assert.match(analyticsHook, /useAnalyticsMetrics/);
  assert.match(analyticsHook, /cooldownRemaining/);
  assert.match(analyticsScreen, /선택 기간 발생/);
  assert.match(adminPageHeader, /export function AdminPageHeader/);
  assert.match(analyticsScreen, /활성 사용자/);
  assert.match(analyticsScreen, />내보내기<\/Button>/);
  assert.match(analyticsScreen, /label: "CSV"/);
  assert.match(analyticsScreen, /label: "JSON"/);
  assert.match(analyticsScreen, /eventNames: filtered\.map/);
  assert.match(analyticsExportHook, /\/api\/amplitude\/metrics\/export/);
  assert.match(analyticsExportRoute, /content-disposition/);
  assert.match(analyticsExportRoute, /force: false/);
  assert.match(analyticsExportServer, /Event Metrics/);
  assert.match(analyticsExportServer, /Active Users/);
  assert.match(analyticsModel, /일별/);
  assert.match(analyticsModel, /주별/);
  assert.match(analyticsModel, /월별/);
  assert.match(adapterEntry, /apiAdminAdapter/);
  assert.match(apiAdapter, /new URLSearchParams\(\{[\s\S]*granularity: query\.granularity,[\s\S]*startDate: query\.startDate,[\s\S]*endDate: query\.endDate/);
  assert.match(apiAdapter, /authenticatedFetch\(`\/api\/amplitude\/metrics\?\$\{params\.toString\(\)\}`/);
  assert.match(apiAdapter, /authenticatedFetch\(`\/api\/amplitude\/dashboard\?/);
  assert.doesNotMatch(apiAdapter, /group-account|GroupAccount/);
  assert.match(dashboardRoute, /getAmplitudeDashboard/);
  assert.match(dashboardRoute, /rangeStartDate/);
  assert.match(dashboardRoute, /rangeEndDate/);
  assert.match(apiAdapter, /const normalizeDashboardAnchor/);
  assert.match(apiAdapter, /query\.rangeStartDate && query\.rangeEndDate/);
  assert.doesNotMatch(dashboardRoute, /fallback|mockAdminAdapter/);
  assert.match(amplitudeRoute, /getAmplitudeMetrics/);
  assert.match(amplitudeRoute, /granularity/);
  assert.match(amplitudeClient, /AMPLITUDE_API_KEY/);
  assert.match(amplitudeClient, /AMPLITUDE_SECRET_KEY/);
  assert.match(amplitudeClient, /REQUEST_CONCURRENCY = 1/);
  assert.match(amplitudeClient, /responseInFlight/);
  assert.match(metricsServer, /event_type: "_all"/);
  assert.match(metricsServer, /event_type_value/);
  assert.match(metricsServer, /fetchEventMetric\(input, "totals"\)/);
  assert.match(metricsServer, /fetchEventMetric\(input, "uniques"\)/);
  assert.match(dashboardServer, /loadAmplitudeUsers/);
  assert.doesNotMatch(`${amplitudeRoute}\n${dashboardRoute}\n${amplitudeClient}\n${metricsServer}\n${dashboardServer}`, /sqlite|cloudflare:workers|D1Database/i);
  assert.match(nextConfig, /output: "standalone"/);
  assert.match(dockerfile, /\.next\/standalone/);
  assert.match(adminApp, /function QrParsingScreen/);
  assert.match(adminApp, /Android 파싱 로직/);
  assert.match(adminApp, /WebView 진입 즉시/);
  assert.match(adminApp, /onOpenQrParsing/);
  assert.match(adminApp, /view === "analytics" && <AnalyticsScreen events=\{data\.analyticsEvents\} metrics=\{analytics\.metrics\}/);
  assert.match(adminApp, /view === "qr-parsing" \? <QrParsingScreen onBack=\{\(\) => navigate\("brands"\)\} \/>/);
  assert.match(adminApp, /from "\.\/features\/brands"/);
  assert.match(adminApp, /from "\.\/features\/poses"/);
  assert.match(adminApp, /from "\.\/features\/manual-booths"/);
  assert.match(adminApp, /view === "stores" \? <ManualBoothScreen \/>/);
  assert.match(adminApp, /view === "brands" \? <BrandScreen onOpenQrParsing=\{\(\) => navigate\("qr-parsing"\)\} \/>/);
  assert.match(adminApp, /view === "poses" \? <PoseScreen \/>/);
  assert.doesNotMatch(adminApp, /function (StoreScreen|StoreEditor|BrandScreen|PoseScreen)\b|data\.(stores|brands|poses)/);
  const dictionaryScreen = adminApp.slice(adminApp.indexOf("function DictionaryScreen"), adminApp.indexOf("function AdminWorkspace"));
  assert.doesNotMatch(adminApp, /빠른 실행|운영 알림|commandOpen|commandQuery|commandItems/);
  assert.doesNotMatch(adminApp, /API 연동 단계|프로토타입에서는|목 데이터가 초기화|참고 화면의|운영 시스템 정상|발송 전 체크리스트|Discord 운영 기록|두 지원 항목은 서로 독립적/);
  assert.match(adminApp, /import koKR from "antd\/locale\/ko_KR"/);
  assert.match(adminApp, /<ConfigProvider locale=\{koKR\} theme=\{\{/);
  const segmentedTheme = adminApp.slice(adminApp.indexOf("Segmented: {"), adminApp.indexOf("Table: {", adminApp.indexOf("Segmented: {")));
  for (const token of ["itemActiveBg", "itemColor", "itemHoverBg", "itemHoverColor", "itemSelectedBg", "itemSelectedColor", "trackBg", "trackPadding"]) {
    assert.match(segmentedTheme, new RegExp(`\\b${token}:`));
  }
  assert.doesNotMatch(adminApp, /BrandSupportStatus|supportSummary|support-tag|title: "지원 현황"/);
  assert.match(dictionaryScreen, /label="원 단어"/);
  assert.match(dictionaryScreen, /label="허용 단어"/);
  assert.match(dictionaryScreen, /placeholder="원 단어 또는 허용 단어 검색"/);
  assert.match(dictionaryScreen, /Input\.TextArea/);
  assert.match(dictionaryScreen, /adminAdapter\.saveDictionary\(\{ canonicalTerm, allowedTerms \}/);
  assert.match(dictionaryScreen, /pageSize: 30/);
  assert.doesNotMatch(dictionaryScreen, /검색 정규화|인샹네컷.*인생네컷으로 연결/);
  assert.match(types, /dictionaries: DictionaryRecord\[\]/);
  assert.match(types, /saveDictionary\(draft: DictionaryDraft/);
  assert.match(mockData, /canonicalTerm: "인생네컷"[\s\S]*인샹네컷/);
  assert.match(mockAdapter, /async saveDictionary\(draft: DictionaryDraft/);
  assert.match(adminApp, /from "\.\/admin-adapter"/);
  assert.match(adapterEntry, /AdminAdapter = apiAdminAdapter/);
  assert.match(mockAdapter, /Prototype records are stored per browser/);
  assert.match(mockAdapter, /ensureStateHydrated/);
  assert.match(localStorageSource, /neki-admin:prototype-snapshot:v1/);
  assert.doesNotMatch(localStorageSource, /indexedDB/);
  assert.match(mockData, /notification-240710-12/);
  assert.match(mockData, /nickname: "네컷요정"/);
  assert.match(mockAdapter, /async searchNotificationRecipients\(query: string\)/);
  assert.match(mockAdapter, /draft\.audience === "selected"/);
  assert.match(types, /export interface AdminAdapter/);
  assert.match(types, /export type AnalyticsEventRecord/);
  assert.match(types, /analyticsEvents: AnalyticsEventRecord\[\]/);
  assert.match(types, /searchNotificationRecipients/);
  assert.match(types, /selectedRecipients: NotificationRecipient\[\]/);
  assert.equal([...mockData.matchAll(/id: "notification-/g)].length, 12);
  assert.doesNotMatch(types, /searchAddresses|findSimilarStores|saveStore|closeStores|findSimilarBrands|saveBrand|uploadPoses|StoreRecord|BrandRecord|PoseRecord/);
  assert.doesNotMatch(mockData, /id: "(store|brand|pose)-/);
  assert.equal([...mockAnalytics.matchAll(/event\("/g)].length, 31);
  assert.match(mockAnalytics, /platform: "Android", trigger/);
  assert.match(mockAnalytics, /export const mockQrParsingRules/);
  assert.match(mockAnalytics, /android-webview-photoism/);
  assert.match(mockAnalytics, /다운로드 안내 후 WebView/);
  assert.match(mockAnalytics, /android-download-photogray/);
  assert.match(mockAnalytics, /ios-native-aura/);
  assert.doesNotMatch(adminApp, /mock-admin-adapter/);
  assert.doesNotMatch(adminApp, /ADDRESS_OPTIONS/);
  assert.doesNotMatch(mockAdapter, /fetch\(|axios|XMLHttpRequest/);
  assert.match(css, /--primary-400:\s*#f55243/);
  assert.match(css, /--radius-lg:\s*16px/);
  assert.match(css, /Pretendard/);
  assert.match(css, /\.brand-filter-heading \{[^}]*min-height: 32px/);
  assert.match(css, /\.brand-filter-reset\.is-placeholder \{ visibility: hidden; \}/);
  assert.match(css, /\.brand-filter-row \{[^}]*grid-template-columns: 96px minmax\(0, 1fr\)/);
  assert.match(css, /\.brand-boolean-mark\.is-yes/);
  assert.match(css, /\.brand-boolean-mark\.is-no/);
  assert.match(css, /\.pose-filter-segmented \{[^}]*min-width: 540px/);
  assert.match(css, /\.analytics-intro-card/);
  assert.match(css, /\.analytics-summary-grid/);
  assert.match(css, /\.instagram-summary-grid \{[^}]*grid-template-columns: repeat\(4, minmax\(0, 1fr\)\)/);
  assert.match(css, /\.instagram-chart-column:focus-visible/);
  assert.match(css, /\.instagram-content-cell/);
  assert.match(css, /\.qr-parsing-card/);
  assert.doesNotMatch(css, /\.brand-filter-segmented\b|\.brand-filter-segment-item\b|\.brand-filter-options\b|\.brand-filter-option\b|\.pose-filter-button\b/);
  assert.doesNotMatch(css, /\.command-(?:trigger|modal|list)\b|\.shortcut\b/);
  assert.match(layout, /images:\s*\["\/og\.png"\]/);
  assert.match(packageJson, /"antd":/);
  assert.match(packageJson, /"@ant-design\/icons":/);
  assert.doesNotMatch(packageJson, /react-loading-skeleton/);

  await assert.rejects(access(new URL("../app/_sites-preview", import.meta.url)));
  await access(new URL("public/og.png", templateRoot));
  await assert.rejects(access(new URL("public/poses", templateRoot)));
  await assert.rejects(access(new URL("../app/api/admin-api", import.meta.url)));
});

test("keeps dashboard metrics date-driven, platform-aware, and isolated behind the adapter", async () => {
  const [adminApp, types, mockAdapter, css] = await Promise.all([
    readFile(new URL("../app/admin/AdminApp.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/admin/types.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/admin/mock-admin-adapter.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/globals.css", import.meta.url), "utf8"),
  ]);

  const dashboardStart = adminApp.indexOf("const DASHBOARD_PRESET_OPTIONS");
  const overviewStart = adminApp.indexOf("function OverviewScreen");
  const dashboardEnd = adminApp.indexOf("type NotificationScreenProps");
  assert.ok(dashboardStart >= 0 && overviewStart > dashboardStart && dashboardEnd > overviewStart);
  const dashboardCode = adminApp.slice(dashboardStart, dashboardEnd);
  const overviewScreen = adminApp.slice(overviewStart, dashboardEnd);

  assert.doesNotMatch(overviewScreen, /바로 시작할 작업|next-actions-card|action-list|사용자에게 알림 보내기|신규 부스 등록하기|브랜드 지원 상태 검토하기/);
  for (const metric of ["DAU", "WAU", "MAU"]) {
    assert.match(dashboardCode, new RegExp(`label: "${metric}"`));
  }
  assert.match(overviewScreen, /<strong>총 사용자<\/strong><small>Amplitude 신규 사용자 누적<\/small>/);
  assert.match(overviewScreen, /aria-label="활성 사용자와 총 사용자"/);

  assert.match(dashboardCode, /\{ label: "오늘", value: "day" \}[\s\S]*\{ label: "이번 주", value: "week" \}[\s\S]*\{ label: "이번 달", value: "month" \}/);
  assert.match(overviewScreen, /<Segmented<Exclude<DashboardGranularity, "range">>[\s\S]*name="dashboard-presets"[\s\S]*options=\{DASHBOARD_PRESET_OPTIONS\}[\s\S]*aria-label="조회 기간 프리셋"/);
  assert.match(overviewScreen, /<DatePicker\.RangePicker[\s\S]*value=\{customRange\}[\s\S]*format="YYYY\.MM\.DD"[\s\S]*placeholder=\{\["시작일", "종료일"\]\}[\s\S]*aria-label="조회 기간"/);
  assert.match(overviewScreen, /DASHBOARD_METRIC_CARDS\.map\(\(item\) => \{[\s\S]*dashboardMetricTrend\(metrics, item\.key, activeMetric\)[\s\S]*\{item\.label\} 추이/);
  assert.match(overviewScreen, /<Button size="small" disabled=\{isEarliestPeriod\} onClick=\{\(\) => movePeriod\(-1\)\}>이전<\/Button>/);
  assert.match(overviewScreen, /<Button size="small" disabled=\{isCurrentPeriod \|\| granularity === "range"\} onClick=\{\(\) => movePeriod\(1\)\}>다음<\/Button>/);
  assert.match(overviewScreen, /setCustomRange\(currentPresetRange\(value, currentDate\)\)/);

  assert.equal(overviewScreen.match(/<Checkbox\.Group\b/g)?.length, 1);
  assert.match(overviewScreen, /<Checkbox\.Group<DashboardUserSeries>[\s\S]*name="dashboard-platform-series"[\s\S]*value=\{visibleSeries\}[\s\S]*options=\{platformOptions\}[\s\S]*onChange=\{\(next\) => next\.length > 0 && setVisibleSeries\(next\)\}[\s\S]*aria-label="누적 사용자 표시 항목"/);
  assert.match(dashboardCode, /value: "total" as const[\s\S]*value: "android" as const[\s\S]*value: "ios" as const/);
  assert.match(dashboardCode, /visibleSeries\.length === 1 && visibleSeries\.includes\(option\.value\)/);
  assert.match(dashboardCode, /aria-label="플랫폼별 활성 사용자 추이"/);
  assert.match(dashboardCode, /visibleSeries\.map\(\(series\) => `\$\{DASHBOARD_SERIES_LABELS\[series\]\}/);
  assert.match(dashboardCode, /data-value=\{visibleSeries\.map/);
  assert.match(overviewScreen, /aria-label="플랫폼별 누적 사용자"[\s\S]*metrics\.totalUsers[\s\S]*metrics\.androidUsers[\s\S]*metrics\.iosUsers/);

  assert.match(overviewScreen, /const \[dashboardLoading, setDashboardLoading\] = useState\(true\)/);
  assert.match(overviewScreen, /const \[dashboardError, setDashboardError\] = useState\(false\)/);
  assert.match(overviewScreen, /const dashboardRequest = useRef\(0\)/);
  assert.match(overviewScreen, /const queryKey = `\$\{granularity\}:\$\{selectedPeriod\.start\.format\("YYYY-MM-DD"\)\}:\$\{selectedPeriod\.end\.startOf\("day"\)\.format\("YYYY-MM-DD"\)\}`/);
  assert.match(overviewScreen, /setMetrics\(result\);[\s\S]*setMetricsQueryKey\(queryKey\)/);
  assert.match(overviewScreen, /const hasCurrentMetrics = metricsQueryKey === queryKey/);
  assert.match(overviewScreen, /const dashboardPending = !dashboardError && \(dashboardLoading \|\| !hasCurrentMetrics\)/);
  assert.match(overviewScreen, /setDashboardLoading\(true\)[\s\S]*setDashboardError\(false\)[\s\S]*adminAdapter\.getDashboardMetrics\([\s\S]*catch[\s\S]*setDashboardError\(true\)[\s\S]*finally[\s\S]*setDashboardLoading\(false\)/);
  assert.match(dashboardCode, /사용자 지표를 불러오고 있어요/);
  assert.match(dashboardCode, /선택한 기간에 사용자 데이터가 없습니다/);
  assert.match(overviewScreen, /dashboardError && !hasCurrentMetrics[\s\S]*title="사용자 지표를 불러오지 못했습니다"[\s\S]*다시 불러오기/);
  assert.match(overviewScreen, /dashboard-error-card" role="alert" aria-live="assertive"/);
  assert.match(overviewScreen, /dashboardError && hasCurrentMetrics && metrics[\s\S]*새 기준의 사용자 지표를 불러오지 못했습니다[\s\S]*다시 시도/);
  assert.match(overviewScreen, /aria-busy=\{dashboardPending\}/);
  assert.match(adminApp, /view === "dashboard" \? <OverviewScreen mode=\{loadMode\} \/>/);
  assert.match(overviewScreen, /minDate=\{DASHBOARD_MIN_DATE\}/);
  assert.match(overviewScreen, /disabledDate=\{\(date\) => date\.startOf\("day"\)\.isBefore\(DASHBOARD_MIN_DATE, "day"\) \|\| date\.startOf\("day"\)\.isAfter\(currentDate, "day"\)\}/);
  assert.match(overviewScreen, /setGranularity\("range"\)/);
  assert.match(overviewScreen, /setCustomRange\(\[start, end\]\)/);
  assert.match(overviewScreen, /setAnchorDate\(end\)/);

  assert.match(types, /export type DashboardGranularity = "day" \| "week" \| "month" \| "range"/);
  assert.match(types, /export type DashboardMetricsQuery = \{[\s\S]*granularity: DashboardGranularity;[\s\S]*anchorDate: string;[\s\S]*rangeStartDate\?: string;[\s\S]*rangeEndDate\?: string;/);
  assert.match(types, /export type DashboardTrendPoint = \{[\s\S]*activeUsers: number;[\s\S]*totalUsers: number \| null;[\s\S]*androidUsers: number \| null;[\s\S]*iosUsers: number \| null;/);
  assert.match(types, /export type DashboardMetrics = \{[\s\S]*hasData: boolean;[\s\S]*dau: DashboardMetricValue;[\s\S]*wau: DashboardMetricValue;[\s\S]*mau: DashboardMetricValue;[\s\S]*trend: DashboardTrendPoint\[\];[\s\S]*metricTrends: Record<DashboardMetricKey, DashboardTrendPoint\[\]\>;/);
  assert.match(types, /getDashboardMetrics\(query: DashboardMetricsQuery, mode\?: LoadMode\): Promise<DashboardMetrics>/);
  assert.match(mockAdapter, /async getDashboardMetrics\(query: DashboardMetricsQuery, mode: LoadMode = "success"\): Promise<DashboardMetrics>/);
  assert.match(mockAdapter, /mode === "error"[\s\S]*사용자 지표를 불러오지 못했습니다/);
  assert.match(mockAdapter, /mode === "empty"[\s\S]*hasData: false[\s\S]*trend: \[\]/);
  assert.match(mockAdapter, /const totalUsers = 6680 \+ \(offset \* 9\) \+ Math\.floor\(offset \/ 4\)/);
  assert.doesNotMatch(mockAdapter, /const totalUsers = androidUsers \+ iosUsers/);
  assert.match(mockAdapter, /const DASHBOARD_EPOCH = dayjs\("2023-01-01"\)/);
  assert.match(mockAdapter, /mode === "empty" \|\| safeAnchor\.isBefore\(DASHBOARD_EPOCH, "day"\)/);
  assert.match(mockAdapter, /dashboardMetricTrendDates\(asOf, query\.granularity, requestedRangeStart, interval\)[\s\S]*\.filter\(\(date\) => !date\.isBefore\(DASHBOARD_EPOCH, "day"\)\)/);
  assert.match(mockAdapter, /const metricTrends = \{[\s\S]*dau: buildMetricTrend\("dau", 1\)[\s\S]*wau: buildMetricTrend\("wau", 7\)[\s\S]*mau: buildMetricTrend\("mau", 30\)/);
  assert.doesNotMatch(overviewScreen, /mockAdminAdapter|mock-admin-adapter/);

  assert.doesNotMatch(css, /\.next-actions-card\b|\.action-list\b/);
  assert.match(css, /\.dashboard-summary-grid \{[^}]*grid-template-columns: repeat\(4, minmax\(0, 1fr\)\)/);
  assert.match(css, /\.dashboard-chart-grid \{[^}]*grid-template-columns: repeat\(2, minmax\(0, 1fr\)\)/);
  assert.match(css, /@media \(max-width: 1240px\) \{[\s\S]*\.dashboard-chart-grid \{ grid-template-columns: 1fr; \}[\s\S]*\}/);
  assert.match(css, /@media \(max-width: 1120px\) \{[\s\S]*\.dashboard-summary-grid \{ grid-template-columns: repeat\(2, minmax\(0, 1fr\)\); \}[\s\S]*\}/);
  const mobileDashboardCss = css.slice(css.indexOf("@media (max-width: 680px)"), css.indexOf("@media (max-width: 520px)"));
  assert.match(mobileDashboardCss, /\.dashboard-date-toolbar \{ display: grid; grid-template-columns: 1fr; \}/);
  assert.match(mobileDashboardCss, /\.dashboard-date-toolbar > \.ant-segmented \.ant-segmented-group \{ display: grid; grid-template-columns: repeat\(3, 1fr\); \}/);
  assert.match(mobileDashboardCss, /\.dashboard-date-controls \{ grid-template-columns: auto minmax\(0, 1fr\) auto; \}/);
  assert.match(mobileDashboardCss, /\.dashboard-platform-heading \{ align-items: flex-start; flex-direction: column; \}/);
  assert.match(css, /@media \(max-width: 420px\) \{[\s\S]*\.dashboard-summary-grid \{ grid-template-columns: 1fr; \}/);
  assert.match(css, /\.dashboard-bar-column:focus-visible::after \{[^}]*content: attr\(data-value\)/);
  assert.match(css, /\.dashboard-bar \{[^}]*min-height: 0/);
  assert.match(dashboardCode, /point\.activeUsers === 0 \? 0 :/);
  assert.match(dashboardCode, /dashboardSeriesValue\(point, series\) === 0 \? 0 :/);
});

test("supports deterministic success, empty, and error fixtures", async () => {
  const [adminApp, adapter] = await Promise.all([
    readFile(new URL("../app/admin/AdminApp.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/admin/mock-admin-adapter.ts", import.meta.url), "utf8"),
  ]);
  assert.match(adminApp, /stateParam === "empty" \|\| stateParam === "error"/);
  assert.match(adapter, /mode === "error"/);
  assert.match(adapter, /mode === "empty"/);
  assert.match(adapter, /poses: \[\]/);
  assert.match(adminApp, /운영 데이터를 불러오지 못했습니다/);
  assert.match(adminApp, /검색 조건에 맞는 부스가 없습니다/);
});
