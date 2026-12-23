import type { KeyMetricsStatus } from "../../../types";
import { authenticatedFetch } from "../../../shared/api/authenticated-fetch";

export class KeyMetricsRequestError extends Error {
  constructor(message: string, public readonly retryAfter = 0) { super(message); }
}

const parse = async (response: Response): Promise<KeyMetricsStatus> => {
  const payload = await response.json();
  if (!response.ok) {
    throw new KeyMetricsRequestError(typeof payload.message === "string" ? payload.message : "핵심 지표를 불러오지 못했습니다.", Number(payload.retryAfter) || 0);
  }
  if (typeof payload.syncing !== "boolean" || !("data" in payload)) throw new KeyMetricsRequestError("핵심 지표 응답을 확인할 수 없습니다.");
  return payload;
};

export const fetchKeyMetrics = async (signal?: AbortSignal) =>
  parse(await authenticatedFetch("/api/amplitude/key-metrics", { signal, cache: "no-store" }));

export const startKeyMetricsSync = async () =>
  parse(await authenticatedFetch("/api/amplitude/key-metrics", { method: "POST", cache: "no-store" }));
