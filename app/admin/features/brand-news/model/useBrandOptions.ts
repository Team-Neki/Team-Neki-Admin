import { useEffect, useState } from "react";
import { fetchBrandOptions } from "../api/collaboration-api";

/** 브랜드 필터 선택지. 실패하면 빈 목록으로 두고 필터만 비활성화한다. */
export function useBrandOptions() {
  const [brands, setBrands] = useState<Array<{ id: number; name: string }>>();
  useEffect(() => {
    const controller = new AbortController();
    fetchBrandOptions(controller.signal).then(
      (data) => { if (!controller.signal.aborted) setBrands(data); },
      () => { if (!controller.signal.aborted) setBrands([]); },
    );
    return () => controller.abort();
  }, []);
  return brands;
}
