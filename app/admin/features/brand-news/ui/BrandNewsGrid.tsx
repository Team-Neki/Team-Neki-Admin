import type { MouseEvent } from "react";
import { Empty, Pagination, Spin, Tag, Typography } from "antd";
import { adminImageUrl } from "../../../shared/api/admin-api-client";
import { serverPagination, type PageState } from "../../../shared/ui/server-pagination";
import type { CollaborationSummary } from "../api/collaboration-api";
import { displayTitle, formatPeriod, sourceLabel, statusColor, statusLabel } from "../model/collaboration";
import { NewsImage } from "./NewsImage";
import styles from "./BrandNewsScreen.module.css";

const { Text } = Typography;

export function BrandNewsGrid({ records, total, loading, filtered, paging, search, onPage, onOpen }: {
  records: CollaborationSummary[]; total?: number; loading: boolean; filtered: boolean; paging: PageState; search: string;
  onPage: (next: PageState) => void; onOpen: (id: number) => void;
}) {
  const open = (event: MouseEvent<HTMLAnchorElement>, id: number) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    onOpen(id);
  };
  return <Spin spinning={loading} description="불러오는 중…">
    <div className={styles.gridRegion} aria-busy={loading}>
      {records.length ? <ul className={styles.grid} aria-label="브랜드 소식 목록">{records.map((record) => {
        const params = new URLSearchParams(search);
        params.set("view", "brand-news");
        params.set("newsId", String(record.id));
        const title = displayTitle(record.title, record.brandName);
        return <li key={record.id}><a data-news-id={record.id} className={styles.newsCard} data-hidden={record.hidden || undefined} href={`?${params}`} onClick={(event) => open(event, record.id)}>
          <div className={styles.cover}><NewsImage key={record.mainImageStorageKey ?? record.id} src={record.mainImageStorageKey ? adminImageUrl(record.mainImageStorageKey) : undefined} alt={`${record.brandName ?? ""} · ${title}`} /></div>
          <div className={styles.newsBody}>
            <div className={styles.newsMeta}><Text strong>{record.brandName ?? "브랜드 미확인"}</Text><Tag color={statusColor[record.status]}>{statusLabel[record.status]}</Tag>{record.hidden && <Tag color="default">숨김</Tag>}{record.edited && <Tag color="purple">수정됨</Tag>}</div>
            <Text type="secondary" className={styles.sourceLabel}>{sourceLabel[record.sourceType]}</Text>
            <h2>{title}</h2>
            <div className={styles.newsFooter}><span>{formatPeriod(record.startDate, record.endDate)}</span><time dateTime={record.publishedOn ?? undefined}>{record.publishedOn ?? "게시일 미확인"}</time></div>
          </div>
        </a></li>;
      })}</ul> : <div className={styles.empty}>{!loading && <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={total ? "이 페이지에 소식이 없습니다." : filtered ? "검색 결과가 없습니다." : "수집된 소식이 없습니다."} />}</div>}
      {/* 페이지가 범위를 넘어 비어도 앞 페이지로 돌아갈 수 있게 전체 건수 기준으로 보인다. */}
      {!!total && <Pagination className={styles.pagination} responsive {...serverPagination(paging, total, onPage)} />}
    </div>
  </Spin>;
}
