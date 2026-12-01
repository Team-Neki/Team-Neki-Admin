import { adminApi } from "../../../shared/api/admin-api-client";
import type { BoothListQuery, BoothSourceType } from "../model/booth-list";

export type Booth = {
  platform: string;
  idx: string;
  brandId: number | null;
  brandName: string | null;
  name: string;
  address: string | null;
  longitude: number | null;
  latitude: number | null;
  sourceType: BoothSourceType;
  exposedOnMap: boolean;
  manualPhotoBoothId: number | null;
};

export type BoothPage = { totalCount: number; totalPages: number; photoBooths: Booth[] };

/** 마지막 Workflow 동기화 기준 지도 부스 전체. 지점명 순. */
export const fetchBooths = (query: BoothListQuery, signal: AbortSignal) =>
  adminApi<BoothPage>("/admin/photo-booth", { query, signal });
