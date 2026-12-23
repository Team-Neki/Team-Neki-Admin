import { authenticatedFetch } from "./authenticated-fetch.ts";

/** Spring admin 이 소유하는 Google 로그인 시작 경로. Next proxy 가 그대로 중계한다. */
export const ADMIN_LOGIN_PATH = "/admin/oauth2/authorization/google";

export class AdminApiError extends Error {
  readonly status: number;
  readonly code?: string;

  constructor(status: number, message: string, code?: string) {
    super(message);
    this.name = "AdminApiError";
    this.status = status;
    this.code = code;
  }
}

type QueryValue = string | number | boolean | null | undefined;

type AdminApiRequest = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  query?: Record<string, QueryValue>;
  body?: unknown;
  signal?: AbortSignal;
};

// apps/admin 은 성공을 BaseResponse { resultCode, message, data }, 실패를 ExceptionMsg { resultCode, message } 로 내려준다.
type Envelope<T> = { resultCode?: string; message?: string; data?: T | null };

const fallbackMessage = (status: number) => {
  if (status === 401) return "로그인이 필요합니다.";
  if (status === 403) return "관리자 권한이 없습니다.";
  if (status === 503) return "관리자 API를 사용할 수 없습니다. 잠시 후 다시 시도해 주세요.";
  return "요청을 처리하지 못했습니다.";
};

export const toQueryString = (query: Record<string, QueryValue> = {}) => {
  const params = new URLSearchParams();
  Object.entries(query).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") params.set(key, String(value));
  });
  const value = params.toString();
  return value ? `?${value}` : "";
};

/** `/admin/**` 를 호출하고 BaseResponse 의 data 만 돌려준다. 실패는 서버 메시지를 담은 AdminApiError 다. */
export async function adminApi<T>(path: string, { method = "GET", query, body, signal }: AdminApiRequest = {}): Promise<T> {
  let response: Response;
  try {
    response = await authenticatedFetch(`${path}${toQueryString(query)}`, {
      method,
      headers: body === undefined ? { Accept: "application/json" } : { Accept: "application/json", "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
      signal,
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new AdminApiError(0, "관리자 API에 연결하지 못했습니다.");
  }
  const payload = await response.json().catch(() => undefined) as Envelope<T> | undefined;
  if (!response.ok) throw new AdminApiError(response.status, payload?.message || fallbackMessage(response.status), payload?.resultCode);
  return (payload?.data ?? null) as T;
}

/** 서버가 내려준 storageKey 를 화면 이미지 경로로 바꾼다. Next proxy 가 `/file/image/**` 를 apps/api 로 중계한다. */
export const adminImageUrl = (storageKey: string) => `/file/image/${storageKey.split("/").map(encodeURIComponent).join("/")}`;
