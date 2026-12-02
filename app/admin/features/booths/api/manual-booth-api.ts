import { adminApi } from "../../../shared/api/admin-api-client";
import type { ManualBoothCreateBody, ManualBoothPatchBody } from "../model/manual-booth";

const BASE_PATH = "/admin/photo-booth/manual";

export type ManualBooth = {
  id: number;
  brandId: number;
  branchName: string;
  address: string;
  phone: string | null;
  longitude: number;
  latitude: number;
  createdAt: string;
  updatedAt: string;
  /** Workflow 동기화로 지도 데이터에 이미 들어갔는지 */
  reflectedOnMap: boolean;
};

export type ManualBoothPage = { totalCount: number; totalPages: number; manualPhotoBooths: ManualBooth[] };

export type BrandOption = { id: number; name: string };

type BrandPage = { totalPages: number; brandInfos: BrandOption[] };

/** page 는 0부터 센다. 최근 등록 순. */
export const fetchManualBooths = (query: { brandId?: number; page: number; size: number }, signal: AbortSignal) =>
  adminApi<ManualBoothPage>(BASE_PATH, { query, signal });

export const fetchManualBooth = (id: number) => adminApi<ManualBooth>(`${BASE_PATH}/${id}`);

export const createManualBooth = (body: ManualBoothCreateBody) => adminApi<null>(BASE_PATH, { method: "POST", body });

export const updateManualBooth = (id: number, body: ManualBoothPatchBody) => adminApi<null>(`${BASE_PATH}/${id}`, { method: "PATCH", body });

export const deleteManualBooth = (id: number) => adminApi<null>(`${BASE_PATH}/${id}`, { method: "DELETE" });

// ponytail: 브랜드 선택지와 이름 표시를 위해 브랜드 전체를 100개씩 미리 읽는다. 브랜드가 수백 개를 넘으면 검색형 Select 로 바꾼다.
export async function fetchAllBrands(signal: AbortSignal) {
  const brands: BrandOption[] = [];
  for (let page = 0, totalPages = 1; page < totalPages; page += 1) {
    const data = await adminApi<BrandPage>("/admin/brand", { query: { page, size: 100 }, signal });
    brands.push(...data.brandInfos.map(({ id, name }) => ({ id, name })));
    totalPages = data.totalPages;
  }
  return brands;
}
