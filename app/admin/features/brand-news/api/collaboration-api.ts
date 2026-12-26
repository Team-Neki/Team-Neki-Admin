import { adminApi } from "../../../shared/api/admin-api-client";

export type CollaborationStatus = "ONGOING" | "UPCOMING" | "END";
export type CollaborationSourceType = "WEB" | "INSTAGRAM";

/** 목록의 title·startDate·endDate·status 는 앱에 보이는 값(관리자 값 우선)이다. edited 는 숨김을 포함하지 않는다. */
export type CollaborationSummary = {
  id: number;
  brandId: number;
  brandName: string | null;
  sourceType: CollaborationSourceType;
  sourceUrl: string;
  title: string | null;
  startDate: string | null;
  endDate: string | null;
  status: CollaborationStatus;
  publishedOn: string | null;
  firstObservedAt: string;
  hidden: boolean;
  edited: boolean;
  mainImageStorageKey: string | null;
};

/** brandId 를 뺀 목록 조건에 맞는 콜라보를 브랜드별로 센 값. 0건인 브랜드는 오지 않는다. */
export type CollaborationBrandCount = { brandId: number; brandName: string | null; count: number };

export type CollaborationPage = { totalCount: number; totalPages: number; collaborations: CollaborationSummary[]; brands: CollaborationBrandCount[] };

/** page 는 0부터. 정렬은 서버가 원문 게시일 최신순으로 고정한다. */
export type CollaborationListParams = { brandId?: number; hidden?: boolean; status?: CollaborationStatus; keyword?: string; page: number; size: number };

export type CollaborationPeriod = { startDate: string | null; endDate: string | null };

/** period 가 null 이면 수집한 기간을 쓴다. period 안의 endDate null 은 종료일 없음(상시)이다. */
export type CollaborationAdminValues = {
  hidden: boolean;
  title: string | null;
  excerpt: string | null;
  period: CollaborationPeriod | null;
};

export type CollaborationDetail = {
  id: number;
  brandId: number;
  brandName: string | null;
  sourceType: CollaborationSourceType;
  sourceUrl: string;
  status: CollaborationStatus;
  publishedOn: string | null;
  firstObservedAt: string;
  collected: { title: string | null; excerpt: string | null; startDate: string | null; endDate: string | null };
  admin: CollaborationAdminValues;
  /** 첫 번째가 대표 이미지다. */
  imageStorageKeys: string[];
};

export const fetchCollaborations = (params: CollaborationListParams, signal: AbortSignal) =>
  adminApi<CollaborationPage>("/admin/collaboration", { query: params, signal });

export const fetchCollaboration = (id: number, signal: AbortSignal) =>
  adminApi<CollaborationDetail>(`/admin/collaboration/${id}`, { signal });

/** 부분 수정이 아니다. 관리자 값 전체를 바꾸므로 항상 모든 필드를 담아 보낸다. */
export const updateCollaboration = (id: number, body: CollaborationAdminValues) =>
  adminApi<CollaborationDetail>(`/admin/collaboration/${id}`, { method: "PUT", body });
