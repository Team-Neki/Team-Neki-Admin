import { adminApi } from "../../../shared/api/admin-api-client";

export type BrandInfo = {
  id: number;
  name: string;
  code: string;
  supportAndroidQr: boolean;
  supportIosQr: boolean;
  exposeToMap: boolean;
  updatedAt: string;
  storageKey: string | null;
};

export type BrandPage = { brandCounts: number; totalPages: number; brandInfos: BrandInfo[] };

/** page 는 0부터. keyword 가 있으면 검색 API 를 쓰고, 검색 API 는 QR·지도 필터를 받지 않는다. */
export type BrandListParams = { keyword?: string; supportsQr?: boolean; exposeToMap?: boolean; page: number; size: number };

type BrandFlags = Pick<BrandInfo, "supportAndroidQr" | "supportIosQr" | "exposeToMap">;
export type BrandCreateBody = BrandFlags & { name: string; code: string; storageKey: string };
export type BrandPatchBody = Partial<BrandFlags & { name: string; storageKey: string }>;

export const fetchBrands = ({ keyword, supportsQr, exposeToMap, page, size }: BrandListParams, signal: AbortSignal) => keyword
  ? adminApi<BrandPage>("/admin/brand/search", { query: { keyword, page, size }, signal })
  : adminApi<BrandPage>("/admin/brand", { query: { supportsQr, exposeToMap, page, size }, signal });

export const createBrand = (body: BrandCreateBody) => adminApi<null>("/admin/brand", { method: "POST", body });

export const updateBrand = (id: number, body: BrandPatchBody) => adminApi<null>(`/admin/brand/${id}`, { method: "PATCH", body });

export const deleteBrand = (id: number) => adminApi<null>(`/admin/brand/${id}`, { method: "DELETE" });
