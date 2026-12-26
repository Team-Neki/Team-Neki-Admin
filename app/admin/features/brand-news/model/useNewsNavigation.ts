import { useEffect, useRef } from "react";

/** 상세를 열 때 목록 위치를 기억했다가 목록으로 돌아오면 그 카드와 스크롤을 되살린다. */
export function useNewsNavigation(detailId: number | undefined, update: (values: Record<string, string>) => void) {
  const origin = useRef<{ id: number; y: number } | null>(null);
  useEffect(() => {
    if (detailId) { window.scrollTo(0, 0); return; }
    document.title = "브랜드 소식 — Neki Admin";
    if (!origin.current) return;
    const { id, y } = origin.current;
    const frame = requestAnimationFrame(() => {
      document.querySelector<HTMLAnchorElement>(`[data-news-id="${id}"]`)?.focus({ preventScroll: true });
      window.scrollTo(0, y);
    });
    return () => cancelAnimationFrame(frame);
  }, [detailId]);
  return {
    open(id: number) { origin.current = { id, y: window.scrollY }; update({ newsId: String(id) }); },
    back() { update({ newsId: "" }); },
  };
}
