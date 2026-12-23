// Node 테스트가 직접 import 하므로 이 모듈은 다른 모듈을 import 하지 않는다.

export type BoothSourceType = "COLLECTED" | "MANUAL";

export type BoothFilters = { brandId?: number; keyword: string; sourceType?: BoothSourceType };

/** page 는 0부터 센다. */
export type BoothListQuery = { brandId?: number; keyword?: string; sourceType?: BoothSourceType; page: number; size: number };

/** 화면 페이지(1부터)를 서버 page(0부터)로 바꾸고, 빈 지점명은 보내지 않는다. */
export function toBoothListQuery({ brandId, keyword, sourceType }: BoothFilters, { page, size }: { page: number; size: number }): BoothListQuery {
  const trimmed = keyword.trim();
  return { brandId, sourceType, page: page - 1, size, ...(trimmed ? { keyword: trimmed } : {}) };
}

export type BoothTab = "all" | "manual";

/**
 * 편집기를 저장하고 닫은 뒤 보여 줄 탭. 열거나 취소할 때는 탭을 건드리지 않는다.
 * 신규 등록만 새 행이 보이는 수동 등록 탭으로 간다. 전체 부스 목록에는 다음 enrich 뒤에 반영된다.
 */
export const tabAfterSave = (tab: BoothTab, created: boolean): BoothTab => created ? "manual" : tab;
