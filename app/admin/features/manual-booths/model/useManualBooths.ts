import { useEffect, useState } from "react";
import { fetchManualBooths, type ManualBoothPage } from "../api/manual-booth-api";

export const MANUAL_BOOTH_PAGE_SIZE = 20;

type State = { key: string; data?: ManualBoothPage; error?: unknown };

/** 브랜드·페이지(1부터)별 목록. 조건이 바뀌면 이전 요청을 취소하고 늦게 도착한 응답은 버린다. */
export function useManualBooths(brandId: number | undefined, page: number) {
  const [version, setVersion] = useState(0);
  const [state, setState] = useState<State>();
  const key = `${brandId}:${page}:${version}`;
  useEffect(() => {
    const controller = new AbortController();
    fetchManualBooths({ brandId, page: page - 1, size: MANUAL_BOOTH_PAGE_SIZE }, controller.signal).then(
      (data) => { if (!controller.signal.aborted) setState({ key, data }); },
      (error) => { if (!controller.signal.aborted) setState((previous) => ({ key, data: previous?.data, error })); },
    );
    return () => controller.abort();
  }, [brandId, page, key]);
  return {
    // 다음 페이지를 읽는 동안 이전 목록을 그대로 보여준다.
    data: state?.data,
    loading: state?.key !== key,
    error: state?.key === key ? state.error : undefined,
    reload: () => setVersion((current) => current + 1),
  };
}
