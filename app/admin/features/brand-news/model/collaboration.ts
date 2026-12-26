import type { CollaborationAdminValues, CollaborationDetail, CollaborationListParams, CollaborationSourceType, CollaborationStatus } from "../api/collaboration-api";

export const TITLE_MAX = 255;
export const EXCERPT_MAX = 10_000;

export const statusLabel: Record<CollaborationStatus, string> = { ONGOING: "진행 중", UPCOMING: "예정", END: "종료" };
export const statusColor: Record<CollaborationStatus, string | undefined> = { ONGOING: "green", UPCOMING: "blue", END: undefined };
export const sourceLabel: Record<CollaborationSourceType, string> = { WEB: "공식 홈페이지", INSTAGRAM: "인스타그램" };

export type HiddenFilter = "all" | "visible" | "hidden";
export const hiddenOptions: Array<{ value: HiddenFilter; label: string }> = [
  { value: "all", label: "숨김 전체" },
  { value: "visible", label: "노출" },
  { value: "hidden", label: "숨김" },
];
export const parseHiddenFilter = (value: string | null): HiddenFilter => value === "visible" || value === "hidden" ? value : "all";

export type StatusFilter = CollaborationStatus | "all";
export const statusOptions: Array<{ value: StatusFilter; label: string }> = [
  { value: "all", label: "상태 전체" },
  ...(["ONGOING", "UPCOMING", "END"] as const).map((value) => ({ value, label: statusLabel[value] })),
];
export const parseStatusFilter = (value: string | null): StatusFilter => value && Object.hasOwn(statusLabel, value) ? value as CollaborationStatus : "all";

/** 화면 필터를 서버 쿼리로 바꾼다. 페이지는 화면 기준 1부터, 서버는 0부터다. */
export function toListParams({ brand, hidden, status, keyword, page, size }: { brand: string; hidden: HiddenFilter; status: StatusFilter; keyword: string; page: number; size: number }): CollaborationListParams {
  const brandId = Number(brand);
  return {
    brandId: Number.isSafeInteger(brandId) && brandId > 0 ? brandId : undefined,
    hidden: hidden === "all" ? undefined : hidden === "hidden",
    status: status === "all" ? undefined : status,
    keyword: keyword.trim() || undefined,
    page: page - 1,
    size,
  };
}

/** 앱도 제목이 없으면 브랜드 이름을 제목으로 쓴다. */
export const displayTitle = (title: string | null, brandName: string | null) => title || brandName || "제목 없음";

/**
 * 비어 있는 날짜의 뜻은 출처마다 다르다. 수집 값은 "못 찾음", 관리자 지정 종료일은 "상시"다.
 * 목록은 둘을 구분할 정보가 없어 빈 칸으로 둔다.
 */
export function formatPeriod(startDate: string | null, endDate: string | null, source: "list" | "collected" | "admin" = "list") {
  const missingStart = source === "list" ? "" : "시작일 미확인";
  const missingEnd = source === "admin" ? "종료일 없음(상시)" : source === "collected" ? "종료일 미확인" : "";
  if (!startDate && !endDate) return source === "admin" ? "시작일 미확인 ~ 종료일 없음(상시)" : source === "collected" ? "미확인" : "기간 없음";
  return `${startDate ?? missingStart} ~ ${endDate ?? missingEnd}`.trim();
}

export type PeriodMode = "collected" | "custom";

/** 수정 폼 상태. 빈 제목·본문은 수집한 값으로 되돌린다는 뜻이다. */
export type CollaborationDraft = {
  hidden: boolean;
  title: string;
  excerpt: string;
  periodMode: PeriodMode;
  startDate: string | null;
  endDate: string | null;
};

/** 관리자 기간이 없으면 수집한 기간을 채워 두어, 직접 지정으로 바꿨을 때 수집 값에서 고쳐 나가게 한다. */
export function toDraft({ admin, collected }: Pick<CollaborationDetail, "admin" | "collected">): CollaborationDraft {
  return {
    hidden: admin.hidden,
    title: admin.title ?? "",
    excerpt: admin.excerpt ?? "",
    periodMode: admin.period ? "custom" : "collected",
    startDate: admin.period ? admin.period.startDate : collected.startDate,
    endDate: admin.period ? admin.period.endDate : collected.endDate,
  };
}

/** PUT 은 관리자 값 전체를 바꾸므로 숨김만 바꿀 때도 모든 필드를 담는다. */
export function toAdminValues(draft: CollaborationDraft): CollaborationAdminValues {
  return {
    hidden: draft.hidden,
    title: draft.title.trim() || null,
    excerpt: draft.excerpt.trim() || null,
    period: draft.periodMode === "custom" ? { startDate: draft.startDate, endDate: draft.endDate } : null,
  };
}

export function findDraftError(draft: CollaborationDraft) {
  if (draft.title.trim().length > TITLE_MAX) return `제목은 ${TITLE_MAX}자까지 입력할 수 있습니다.`;
  if (draft.excerpt.trim().length > EXCERPT_MAX) return `본문은 ${EXCERPT_MAX.toLocaleString("ko-KR")}자까지 입력할 수 있습니다.`;
  if (draft.periodMode === "custom" && draft.startDate && draft.endDate && draft.startDate > draft.endDate) return "시작일이 종료일보다 늦습니다.";
  return undefined;
}

export const sameAdminValues = (a: CollaborationAdminValues, b: CollaborationAdminValues) => JSON.stringify(a) === JSON.stringify(b);
