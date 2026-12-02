import { useEffect, useState } from "react";
import { fetchBooths, type BoothPage } from "../api/booth-api";
import type { BoothListQuery } from "./booth-list";

type State = { key: string; data?: BoothPage; error?: unknown };

/** 전체 부스 목록. 조건이 바뀌면 이전 요청을 취소하고 늦게 도착한 응답은 버린다. */
export function useBooths({ brandId, keyword, sourceType, page, size }: BoothListQuery) {
  const [version, setVersion] = useState(0);
  const [state, setState] = useState<State>();
  const key = JSON.stringify([brandId, keyword, sourceType, page, size, version]);
  useEffect(() => {
    const controller = new AbortController();
    fetchBooths({ brandId, keyword, sourceType, page, size }, controller.signal).then(
      (data) => { if (!controller.signal.aborted) setState({ key, data }); },
      (error) => { if (!controller.signal.aborted) setState((previous) => ({ key, data: previous?.data, error })); },
    );
    return () => controller.abort();
  }, [brandId, keyword, sourceType, page, size, key]);
  return {
    data: state?.data,
    loading: state?.key !== key,
    error: state?.key === key ? state.error : undefined,
    reload: () => setVersion((current) => current + 1),
  };
}
