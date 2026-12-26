import { useEffect, useState } from "react";
import { fetchCollaboration, type CollaborationDetail } from "../api/collaboration-api";

type Result = { key: string; data?: CollaborationDetail; error?: unknown };

/** 상세 한 건. 저장 응답(상세와 같은 모양)은 replace 로 바로 반영한다. */
export function useCollaboration(id: number) {
  const [reloadCount, setReloadCount] = useState(0);
  const [result, setResult] = useState<Result>();
  const key = `${id}:${reloadCount}`;
  useEffect(() => {
    const controller = new AbortController();
    fetchCollaboration(id, controller.signal).then(
      (data) => { if (!controller.signal.aborted) setResult({ key, data }); },
      (error: unknown) => { if (!controller.signal.aborted) setResult({ key, error }); },
    );
    return () => controller.abort();
  }, [key, id]);
  const current = result?.key === key ? result : undefined;
  return {
    data: current?.data,
    error: current?.error,
    loading: !current,
    reload: () => setReloadCount((count) => count + 1),
    replace: (data: CollaborationDetail) => setResult({ key, data }),
  };
}
