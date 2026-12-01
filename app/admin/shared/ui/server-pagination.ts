import type { PaginationProps } from "antd";

/** 서버 목록 페이지 크기. apps/admin 목록 API 의 size 상한(100)을 넘지 않는다. */
export const PAGE_SIZE_OPTIONS = [20, 50, 100];

/** page 는 화면 기준 1부터 센다. 서버에는 page - 1 로 보낸다. */
export type PageState = { page: number; size: number };

export const FIRST_PAGE: PageState = { page: 1, size: PAGE_SIZE_OPTIONS[0] };

/** antd Table·Pagination 공통 설정. 페이지 크기를 바꾸면 1페이지로 돌아간다. */
export const serverPagination = (state: PageState, total: number | undefined, onChange: (next: PageState) => void): PaginationProps => ({
  current: state.page,
  pageSize: state.size,
  total,
  showSizeChanger: true,
  pageSizeOptions: PAGE_SIZE_OPTIONS,
  showTotal: (count) => `총 ${count}개`,
  onChange: (page, size) => onChange({ page: size === state.size ? page : 1, size }),
});
