import { useCallback, useEffect, useState } from "react";
import { fetchPoses, type PoseListResponse } from "../api/pose-api";
import { toPoseListQuery, type PoseFilter } from "./poses";

type Result = { key: string; data?: PoseListResponse; error?: unknown };

/** 필터가 바뀌면 이전 요청을 취소하고 다시 읽는다. 응답이 현재 필터의 것인지 key 로 판단한다. */
export function usePoseList({ headCount, relation, page, size }: PoseFilter) {
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState<Result>();
  const key = `${headCount}/${relation}/${page}/${size}/${version}`;

  useEffect(() => {
    const controller = new AbortController();
    fetchPoses(toPoseListQuery({ headCount, relation, page, size }), controller.signal).then(
      (data) => { if (!controller.signal.aborted) setResult({ key, data }); },
      (error) => { if (!controller.signal.aborted) setResult({ key, error }); },
    );
    return () => controller.abort();
  }, [headCount, relation, page, size, key]);

  const current = result?.key === key;
  return {
    // 다음 페이지를 읽는 동안에는 이전 목록을 유지한다.
    data: result?.data,
    loading: !current,
    error: current ? result.error : undefined,
    reload: useCallback(() => setVersion((value) => value + 1), []),
  };
}
