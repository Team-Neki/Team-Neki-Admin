import { useEffect, useEffectEvent, useState } from "react";
import type { PageState } from "../../../shared/ui/server-pagination";
import { fetchCategories, fetchHistory, fetchKeywords, fetchPublication, fetchVersions } from "../api/dictionary-api";

type State<T> = { key: string; data?: T; error?: unknown };

/** key 가 바뀌면 이전 요청을 취소하고 다시 읽는다. 새 응답 전까지 직전 데이터를 유지하고, key 가 없으면 요청하지 않는다. */
function useServerQuery<T>(key: string | undefined, load: (signal: AbortSignal) => Promise<T>) {
  const [reloadCount, setReloadCount] = useState(0);
  const [state, setState] = useState<State<T>>();
  const requestKey = key === undefined ? undefined : `${key}:${reloadCount}`;
  const request = useEffectEvent(load);
  useEffect(() => {
    if (requestKey === undefined) return;
    const controller = new AbortController();
    request(controller.signal).then(
      (data) => { if (!controller.signal.aborted) setState({ key: requestKey, data }); },
      (error: unknown) => { if (!controller.signal.aborted) setState((previous) => ({ key: requestKey, data: previous?.data, error })); },
    );
    return () => controller.abort();
  }, [requestKey]);
  return {
    data: state?.data,
    loading: requestKey !== undefined && state?.key !== requestKey,
    error: state?.key === requestKey ? state?.error : undefined,
    reload: () => setReloadCount((count) => count + 1),
  };
}

export const useCategories = () => useServerQuery("categories", fetchCategories);

/** page 는 화면 기준 1부터. 카테고리가 없으면 요청하지 않는다. */
export function useKeywords(categoryId: number | undefined, query: string, { page, size }: PageState) {
  const trimmed = query.trim();
  return useServerQuery(
    categoryId === undefined ? undefined : JSON.stringify([categoryId, trimmed, page, size]),
    (signal) => fetchKeywords(categoryId!, { query: trimmed, page: page - 1, size }, signal),
  );
}

export const usePublication = () => useServerQuery("publication", fetchPublication);

export const useVersions = ({ page, size }: PageState) =>
  useServerQuery(`versions:${page}:${size}`, (signal) => fetchVersions({ page: page - 1, size }, signal));

export const usePublicationHistory = ({ page, size }: PageState) =>
  useServerQuery(`history:${page}:${size}`, (signal) => fetchHistory({ page: page - 1, size }, signal));
