import { adminApi } from "../../../shared/api/admin-api-client";

export type Category = { id: number; name: string; keywordCount: number };

export type KeywordBody = { keyword: string; synonyms: string[]; typos: string[]; abbreviations: string[] };
export type KeywordItem = KeywordBody & { id: number; updatedAt: string };
export type BulkKeywordRow = KeywordBody & { category: string };
/** errors 가 있으면 아무것도 저장되지 않는다. row 는 요청 rows 의 1부터 센 순번. */
export type BulkKeywordResult = { created: number; updated: number; errors: { row: number; message: string }[] };
export type KeywordPage = { totalCount: number; totalPages: number; keywords: KeywordItem[] };

export type VersionItem = {
  id: number;
  version: number;
  checksum: string;
  sizeBytes: number;
  note: string | null;
  createdBy: string | null;
  createdAt: string;
  active: boolean;
  s3Key: string | null;
};
export type VersionPage = { totalCount: number; totalPages: number; versions: VersionItem[] };

export type Publication = {
  feature: "DICTIONARY";
  s3Prefix: string;
  scheduleEnabled: boolean;
  scheduleIntervalMinutes: number;
  activeVersion: VersionItem | null;
  lastScheduledAt: string | null;
};
export type PublicationSettings = Pick<Publication, "s3Prefix" | "scheduleEnabled" | "scheduleIntervalMinutes">;

export type HistoryItem = {
  id: number;
  action: "PUBLISH" | "ROLLBACK" | "SCHEDULED";
  version: number;
  result: "SUCCESS" | "FAILURE";
  message: string | null;
  actor: string | null;
  s3Key: string;
  createdAt: string;
};
export type HistoryPage = { totalCount: number; totalPages: number; history: HistoryItem[] };

/** page 는 0부터, size 는 100 이하. */
type PageQuery = { page: number; size: number };

const CATEGORIES = "/admin/dictionary/categories";
const KEYWORDS = "/admin/dictionary/keywords";
const PUBLICATION = "/admin/publications/dictionary";

export const fetchCategories = (signal: AbortSignal) => adminApi<Category[]>(CATEGORIES, { signal });

export const createCategory = (name: string) => adminApi<Category>(CATEGORIES, { method: "POST", body: { name } });

export const renameCategory = (id: number, name: string) => adminApi<Category>(`${CATEGORIES}/${id}`, { method: "PATCH", body: { name } });

/** 키워드가 남아 있으면 400 이다. */
export const deleteCategory = (id: number) => adminApi<null>(`${CATEGORIES}/${id}`, { method: "DELETE" });

/** query 는 키워드와 모든 변형어에서 찾는다. */
export const fetchKeywords = (categoryId: number, query: PageQuery & { query: string }, signal: AbortSignal) =>
  adminApi<KeywordPage>(`${CATEGORIES}/${categoryId}/keywords`, { query, signal });

export const createKeyword = (categoryId: number, body: KeywordBody) => adminApi<KeywordItem>(`${CATEGORIES}/${categoryId}/keywords`, { method: "POST", body });

/** 세 목록을 통째로 바꾼다. */
export const updateKeyword = (id: number, body: KeywordBody) => adminApi<KeywordItem>(`${KEYWORDS}/${id}`, { method: "PUT", body });

/** 카테고리 이름으로 찾고, 같은 카테고리에 같은 키워드가 있으면 세 목록을 통째로 바꾼다. 1~1000행. */
export const bulkUpsertKeywords = (rows: BulkKeywordRow[]) => adminApi<BulkKeywordResult>(`${KEYWORDS}/bulk`, { method: "POST", body: { rows } });

export const deleteKeyword = (id: number) => adminApi<null>(`${KEYWORDS}/${id}`, { method: "DELETE" });

export const fetchPublication = (signal: AbortSignal) => adminApi<Publication>(PUBLICATION, { signal });

export const updatePublication = (body: Partial<PublicationSettings>) => adminApi<Publication>(PUBLICATION, { method: "PATCH", body });

/** 최신 버전부터. */
export const fetchVersions = (query: PageQuery, signal: AbortSignal) => adminApi<VersionPage>(`${PUBLICATION}/versions`, { query, signal });

export const createVersion = (note: string) => adminApi<VersionItem>(`${PUBLICATION}/versions`, { method: "POST", body: note ? { note } : {} });

/** Prefect 에 발행 실행을 요청만 한다(202). 업로드 결과는 발행 이력과 활성 버전으로 확인한다. Prefect 에 요청하지 못하면 503 D-24. */
export const publishVersion = (version: number) => adminApi<{ runId: string }>(`${PUBLICATION}/versions/${version}/publish`, { method: "POST" });

export const fetchHistory = (query: PageQuery, signal: AbortSignal) => adminApi<HistoryPage>(`${PUBLICATION}/history`, { query, signal });
