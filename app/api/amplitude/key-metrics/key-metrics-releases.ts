// 스프린트 돌아보기에 쓰는 배포와 목표 지표. 배포일은 새 버전을 처음 쓴 날(스토어 출시일) 기준.
// 최근 90일 안의 배포만 계산한다. 배포 전 4주와 배포일부터 4주(오늘까지)를 비교한다.

type EventRef = { event: string; where?: Record<string, string>; measure?: "users" | "events" };
type GoalBase = { label: string; why: string; better: "up" | "down"; target: number | null };

// rate: num ÷ den 비율(%), avg: 1명당 평균 횟수(num 횟수 ÷ den 사람)
export type RatioGoalConfig = GoalBase & { format: "rate" | "avg"; num: EventRef; den: EventRef; measure: "users" | "events" };
// time: from → to 까지 걸린 시간 중간값(초), 1시간 안에 이어진 경우만
export type TimeGoalConfig = GoalBase & { format: "time"; from: string; to: string };
export type GoalConfig = RatioGoalConfig | TimeGoalConfig;

export type ReleaseConfig = { date: string; name: string; note: string; goals: GoalConfig[]; unmeasured?: string[] };

export const KEY_METRICS_RELEASES: ReleaseConfig[] = [
  {
    date: "2026-11-20",
    name: "8-1 포즈 콘텐츠",
    note: "신규 포즈 콘텐츠 추가와 인원수 필터. iOS 1.4.1(11/18)·Android 1.4.5(11/20) 첫 사용일 기준.",
    goals: [
      { label: "포즈 탭에서 상세까지 본 비율", why: "새 포즈가 눌러볼 만한지", format: "rate", num: { event: "pose_detail_click" }, den: { event: "pose_view" }, measure: "users", better: "up", target: null },
      { label: "포즈 탭에서 북마크한 비율", why: "새 포즈를 저장해둘 만큼 마음에 드는지", format: "rate", num: { event: "pose_bookmark" }, den: { event: "pose_view" }, measure: "users", better: "up", target: null },
      { label: "앱 사용자 중 포즈 탭에 들어온 비율", why: "새 콘텐츠로 포즈 탭을 더 찾는지", format: "rate", num: { event: "pose_view" }, den: { event: "_active" }, measure: "users", better: "up", target: null },
    ],
    unmeasured: ["신규 포즈만 따로 보기: 북마크 이벤트에 포즈 ID가 없어 신규·기존을 나눌 수 없어요."],
  },
  {
    date: "2026-10-24",
    name: "7차 지도 검색",
    note: "지도 검색 추가. iOS 1.3.0·Android 1.4.0 첫 사용일 기준.",
    goals: [
      { label: "앱 사용자 중 지도 검색을 쓴 비율", why: "검색이 발견되고 쓰이는지", format: "rate", num: { event: "map_search_view" }, den: { event: "_active" }, measure: "users", better: "up", target: null },
      { label: "지도를 옮겨 재검색한 횟수 (1명당)", why: "원하는 매장을 찾으려고 지도를 오래 헤매는 사람이 줄었는지", format: "avg", num: { event: "map_re_search", measure: "events" }, den: { event: "map_re_search" }, measure: "users", better: "down", target: null },
      { label: "지도 진입 → 부스 선택까지 걸린 시간", why: "원하는 부스를 더 빨리 찾는지 (1시간 안에 고른 사람의 중간값)", format: "time", from: "map_view", to: "booth_select", better: "down", target: null },
      { label: "검색 중 결과가 없었던 비율", why: "찾는 매장이 실제로 나오는지", format: "rate", num: { event: "map_search_result", where: { result_status: "unmatched" } }, den: { event: "map_search_result" }, measure: "events", better: "down", target: null },
    ],
  },
];
