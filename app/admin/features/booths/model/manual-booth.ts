// Node 테스트가 직접 import 하므로 이 모듈은 다른 모듈을 import 하지 않는다.

export type ManualBoothDraft = {
  brandId?: number;
  branchName: string;
  address: string;
  phone: string;
  longitude: number | null;
  latitude: number | null;
};

export type ManualBoothCreateBody = { brandId: number; branchName: string; address: string; phone: string; longitude: number; latitude: number };
export type ManualBoothPatchBody = Partial<Omit<ManualBoothCreateBody, "brandId">>;

type ManualBoothSource = { brandId: number; branchName: string; address: string; phone: string | null; longitude: number; latitude: number };

export const EMPTY_DRAFT: ManualBoothDraft = { branchName: "", address: "", phone: "", longitude: null, latitude: null };

export const toDraft = (booth: ManualBoothSource): ManualBoothDraft => ({
  brandId: booth.brandId, branchName: booth.branchName, address: booth.address, phone: booth.phone ?? "", longitude: booth.longitude, latitude: booth.latitude,
});

// 서버 검증과 같은 범위: 경도 124.5~132.0, 위도 33.0~38.6
export const isInKorea = (longitude: number, latitude: number) =>
  longitude >= 124.5 && longitude <= 132 && latitude >= 33 && latitude <= 38.6;

/** 입력 오류 문구를 돌려준다. 저장할 수 있으면 null. */
export function validateDraft(draft: ManualBoothDraft) {
  if (draft.brandId === undefined) return "브랜드를 선택해 주세요.";
  if (!draft.branchName.trim()) return "지점명을 입력해 주세요.";
  if (!draft.address.trim()) return "주소를 입력해 주세요.";
  if (draft.longitude === null || draft.latitude === null) return "경도와 위도를 입력해 주세요.";
  if (!isInKorea(draft.longitude, draft.latitude)) return "좌표가 국내 범위(경도 124.5~132.0, 위도 33.0~38.6)를 벗어났습니다.";
  return null;
}

/** validateDraft 를 통과한 초안만 받는다. 빈 연락처는 ""(없음)로 보낸다. */
export const toCreateBody = (draft: ManualBoothDraft): ManualBoothCreateBody => ({
  brandId: draft.brandId!, branchName: draft.branchName.trim(), address: draft.address.trim(), phone: draft.phone.trim(), longitude: draft.longitude!, latitude: draft.latitude!,
});

/** 바뀐 필드만 담는다. 경도·위도는 하나만 바뀌어도 함께 보내고, 지운 연락처는 ""로 보낸다. 바뀐 것이 없으면 null. */
export function toPatchBody(original: ManualBoothDraft, draft: ManualBoothDraft): ManualBoothPatchBody | null {
  const body: ManualBoothPatchBody = {};
  const branchName = draft.branchName.trim();
  const address = draft.address.trim();
  const phone = draft.phone.trim();
  if (branchName !== original.branchName) body.branchName = branchName;
  if (address !== original.address) body.address = address;
  if (phone !== original.phone) body.phone = phone;
  if (draft.longitude !== original.longitude || draft.latitude !== original.latitude) {
    body.longitude = draft.longitude!;
    body.latitude = draft.latitude!;
  }
  return Object.keys(body).length ? body : null;
}

// 목록 항목에는 브랜드 이름이 없어 브랜드 목록으로 찾는다. 삭제된 브랜드는 id 로 표시한다.
export const brandName = (brands: Array<{ id: number; name: string }>, id: number) =>
  brands.find((brand) => brand.id === id)?.name ?? `브랜드 #${id}`;
