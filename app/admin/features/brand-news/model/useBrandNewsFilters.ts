import { useSyncExternalStore } from "react";
import { PAGE_SIZE_OPTIONS } from "../../../shared/ui/server-pagination";
import { parseHiddenFilter, parseStatusFilter } from "./collaboration";

const subscribe = (onChange: () => void) => {
  window.addEventListener("popstate", onChange);
  return () => window.removeEventListener("popstate", onChange);
};
const read = () => window.location.search;
const readServer = () => "";

const positiveInteger = (value: string | null) => {
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : undefined;
};

/** 필터·페이지·상세 id 를 URL 에 두어 새로고침과 뒤로 가기에서도 유지한다. */
export function useBrandNewsFilters() {
  const search = useSyncExternalStore(subscribe, read, readServer);
  const params = new URLSearchParams(search);
  const size = positiveInteger(params.get("newsSize"));
  return {
    search,
    keyword: params.get("newsQuery") ?? "",
    detailId: positiveInteger(params.get("newsId")),
    brand: params.get("newsBrand") ?? "all",
    hidden: parseHiddenFilter(params.get("newsHidden")),
    status: parseStatusFilter(params.get("newsStatus")),
    page: positiveInteger(params.get("newsPage")) ?? 1,
    size: size && PAGE_SIZE_OPTIONS.includes(size) ? size : PAGE_SIZE_OPTIONS[0],
    update(values: Record<string, string>, replace = false) {
      const url = new URL(window.location.href);
      for (const [key, value] of Object.entries(values)) {
        if (value) url.searchParams.set(key, value);
        else url.searchParams.delete(key);
      }
      window.history[replace ? "replaceState" : "pushState"]({}, "", url);
      window.dispatchEvent(new PopStateEvent("popstate"));
    },
  };
}
