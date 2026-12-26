import { useEffect, useState } from "react";
import { fetchCollaborations, type CollaborationListParams, type CollaborationPage } from "../api/collaboration-api";

type Result = { key: string; data?: CollaborationPage; error?: unknown };

/** 조건이 바뀌면 이전 요청을 취소한다. 새 응답이 오기 전까지 직전 목록을 유지한다. */
export function useCollaborationList({ brandId, hidden, status, keyword, page, size }: CollaborationListParams) {
  const [reloadCount, setReloadCount] = useState(0);
  const [result, setResult] = useState<Result>();
  const key = JSON.stringify([brandId, hidden, status, keyword, page, size, reloadCount]);
  useEffect(() => {
    const controller = new AbortController();
    fetchCollaborations({ brandId, hidden, status, keyword, page, size }, controller.signal).then(
      (data) => { if (!controller.signal.aborted) setResult({ key, data }); },
      (error: unknown) => { if (!controller.signal.aborted) setResult((previous) => ({ key, data: previous?.data, error })); },
    );
    return () => controller.abort();
  }, [key, brandId, hidden, status, keyword, page, size]);
  return {
    data: result?.data,
    error: result?.key === key ? result.error : undefined,
    loading: result?.key !== key,
    reload: () => setReloadCount((count) => count + 1),
  };
}
