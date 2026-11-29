import { useEffect, useState } from "react";
import { fetchBrands, type BrandListParams, type BrandPage } from "../api/brand-api";

type Result = { key: string; data?: BrandPage; error?: unknown };

/** 조건이 바뀌면 이전 요청을 취소한다. 새 응답이 오기 전까지 직전 목록을 유지한다. */
export function useBrandList({ keyword, supportsQr, exposeToMap, page, size }: BrandListParams) {
  const [reloadCount, setReloadCount] = useState(0);
  const [result, setResult] = useState<Result>();
  const key = JSON.stringify([keyword, supportsQr, exposeToMap, page, size, reloadCount]);
  useEffect(() => {
    const controller = new AbortController();
    fetchBrands({ keyword, supportsQr, exposeToMap, page, size }, controller.signal).then(
      (data) => { if (!controller.signal.aborted) setResult({ key, data }); },
      (error: unknown) => { if (!controller.signal.aborted) setResult((previous) => ({ key, data: previous?.data, error })); },
    );
    return () => controller.abort();
  }, [key, keyword, supportsQr, exposeToMap, page, size]);
  return {
    data: result?.data,
    error: result?.key === key ? result.error : undefined,
    loading: result?.key !== key,
    reload: () => setReloadCount((count) => count + 1),
  };
}
