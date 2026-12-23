import { useEffect, useState } from "react";
import { fetchAllBrands, type BrandOption } from "../api/manual-booth-api";

type State = { version: number; brands?: BrandOption[]; error?: unknown };

/** 브랜드 필터·선택지와 brandId 이름 표시에 쓰는 브랜드 전체 목록. */
export function useBrandOptions() {
  const [version, setVersion] = useState(0);
  const [state, setState] = useState<State>();
  useEffect(() => {
    const controller = new AbortController();
    fetchAllBrands(controller.signal).then(
      (brands) => { if (!controller.signal.aborted) setState({ version, brands }); },
      (error) => { if (!controller.signal.aborted) setState((previous) => ({ version, brands: previous?.brands, error })); },
    );
    return () => controller.abort();
  }, [version]);
  return {
    brands: state?.brands ?? [],
    loading: state?.version !== version,
    error: state?.version === version ? state.error : undefined,
    reload: () => setVersion((current) => current + 1),
  };
}
