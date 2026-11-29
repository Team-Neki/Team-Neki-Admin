// 타입만 가져온다. Node 테스트가 이 모듈을 직접 불러오므로 런타임 import 를 두지 않는다.
import type { BrandCreateBody, BrandInfo, BrandListParams, BrandPatchBody } from "../api/brand-api";

export type BrandQrFilter = "supported" | "unsupported";
export type BrandMapFilter = "visible" | "hidden";
export type BrandDraft = Pick<BrandInfo, "name" | "code" | "supportAndroidQr" | "supportIosQr" | "exposeToMap">;

export const BRAND_PAGE_SIZE = 20;

export const EMPTY_BRAND_DRAFT: BrandDraft = { name: "", code: "", supportAndroidQr: false, supportIosQr: false, exposeToMap: false };

const FLAG_KEYS = ["supportAndroidQr", "supportIosQr", "exposeToMap"] as const;

// 한쪽만 고르면 그 값으로, 둘 다 고르거나 고르지 않으면 필터를 보내지 않는다.
const pickFlag = <T extends string>(values: T[], yes: T) => values.length === 1 ? values[0] === yes : undefined;

/** 화면의 1부터 시작하는 페이지와 필터를 서버 조회 조건으로 바꾼다. */
export function toBrandListParams({ keyword, qrFilters, mapFilters, page }: { keyword: string; qrFilters: BrandQrFilter[]; mapFilters: BrandMapFilter[]; page: number }): BrandListParams {
  const paging = { page: page - 1, size: BRAND_PAGE_SIZE };
  const trimmed = keyword.trim();
  if (trimmed) return { keyword: trimmed, ...paging };
  return { supportsQr: pickFlag(qrFilters, "supported"), exposeToMap: pickFlag(mapFilters, "visible"), ...paging };
}

export const toBrandDraft = ({ name, code, supportAndroidQr, supportIosQr, exposeToMap }: BrandInfo): BrandDraft => ({ name, code, supportAndroidQr, supportIosQr, exposeToMap });

/** 저장 전에 막을 입력 오류. 길이 제한은 입력 필드의 maxLength 가 맡는다. */
export function findDraftError(draft: BrandDraft, creating: boolean, hasLogo: boolean) {
  if (!draft.name.trim()) return "브랜드명을 입력해 주세요.";
  if (creating && !draft.code.trim()) return "브랜드 코드를 입력해 주세요.";
  if (creating && !hasLogo) return "로고 이미지를 선택해 주세요.";
  return undefined;
}

export const toCreateBody = (draft: BrandDraft, storageKey: string): BrandCreateBody => ({
  name: draft.name.trim(),
  code: draft.code.trim(),
  storageKey,
  supportAndroidQr: draft.supportAndroidQr,
  supportIosQr: draft.supportIosQr,
  exposeToMap: draft.exposeToMap,
});

/** 바뀐 필드만 담는다. code 는 수정할 수 없어 비교하지 않고, 바뀐 것이 없으면 null 이다. */
export function toPatchBody(original: BrandInfo, draft: BrandDraft, storageKey?: string): BrandPatchBody | null {
  const body: BrandPatchBody = {};
  const name = draft.name.trim();
  if (name !== original.name) body.name = name;
  if (storageKey) body.storageKey = storageKey;
  FLAG_KEYS.forEach((key) => { if (draft[key] !== original[key]) body[key] = draft[key]; });
  return Object.keys(body).length ? body : null;
}
