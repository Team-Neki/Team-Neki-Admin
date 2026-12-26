"use client";

import ReloadOutlined from "@ant-design/icons/ReloadOutlined";
import { Button, Card, Empty, Input, Select, Spin, Typography } from "antd";
import { useEffect } from "react";
import type { CollaborationPage } from "../api/collaboration-api";
import { AdminApiStatePanel } from "../../../shared/ui/AdminApiStatePanel";
import { AdminPageHeader } from "../../../shared/ui/AdminPageHeader";
import { AdminApiError } from "../../../shared/api/admin-api-client";
import { displayTitle, hiddenOptions, statusOptions, toListParams, type HiddenFilter, type StatusFilter } from "../model/collaboration";
import { useBrandNewsFilters } from "../model/useBrandNewsFilters";
import { useCollaboration } from "../model/useCollaboration";
import { useCollaborationList } from "../model/useCollaborationList";
import { useNewsNavigation } from "../model/useNewsNavigation";
import { BrandNewsDetail } from "./BrandNewsDetail";
import { BrandNewsGrid } from "./BrandNewsGrid";
import styles from "./BrandNewsScreen.module.css";

const { Text } = Typography;

export function BrandNewsScreen() {
  const filters = useBrandNewsFilters();
  const list = useCollaborationList(toListParams(filters));
  const brandOptions = toBrandOptions(filters.brand, list.data);
  const navigation = useNewsNavigation(filters.detailId, filters.update);
  const filtered = filters.brand !== "all" || filters.hidden !== "all" || filters.status !== "all" || !!filters.keyword.trim();
  return filters.detailId
    ? <DetailView key={filters.detailId} id={filters.detailId} onBack={navigation.back} onSaved={list.reload} />
    : <>
      <AdminPageHeader title="브랜드 소식" action={<Button icon={<ReloadOutlined />} loading={list.loading} onClick={list.reload}>새로고침</Button>} />
      <Card className={`content-card table-card ${styles.card}`}>
        <div className={styles.filters}>
          <Select className={styles.brand} aria-label="브랜드 필터" loading={!list.data} value={filters.brand} options={brandOptions} onChange={(value) => filters.update({ newsBrand: value === "all" ? "" : value, newsPage: "" })} />
          <Select<HiddenFilter> className={styles.hidden} aria-label="숨김 필터" value={filters.hidden} options={hiddenOptions} onChange={(value) => filters.update({ newsHidden: value === "all" ? "" : value, newsPage: "" })} />
          <Select<StatusFilter> className={styles.status} aria-label="상태 필터" value={filters.status} options={statusOptions} onChange={(value) => filters.update({ newsStatus: value === "all" ? "" : value, newsPage: "" })} />
          <Input.Search key={filters.keyword} className={styles.search} defaultValue={filters.keyword} allowClear placeholder="제목·본문 검색" aria-label="브랜드 소식 검색" onSearch={(value) => filters.update({ newsQuery: value.trim(), newsPage: "" })} />
          <Button type="text" icon={<ReloadOutlined />} disabled={!filtered} onClick={() => filters.update({ newsBrand: "", newsHidden: "", newsStatus: "", newsQuery: "", newsPage: "" })}>초기화</Button>
        </div>
        {list.error ? <AdminApiStatePanel error={list.error} onRetry={list.reload} /> : <>
          <div className={styles.summary} aria-live="polite"><Text strong>{list.data ? `${list.data.totalCount}건` : "불러오는 중…"}</Text></div>
          <BrandNewsGrid records={list.data?.collaborations ?? []} total={list.data?.totalCount} loading={list.loading} filtered={filtered} paging={{ page: filters.page, size: filters.size }} search={filters.search} onPage={({ page, size }) => filters.update({ newsPage: page > 1 ? String(page) : "", newsSize: String(size) })} onOpen={navigation.open} />
        </>}
      </Card>
    </>;
}

/** 서버가 집계한 브랜드만 보인다. 선택한 브랜드가 다른 조건 때문에 집계에서 빠져도 선택값은 남긴다. */
function toBrandOptions(selected: string, data: CollaborationPage | undefined) {
  const options = [{ value: "all", label: "전체 브랜드" }, ...(data?.brands ?? []).map(({ brandId, brandName, count }) => ({ value: String(brandId), label: `${brandName ?? "브랜드 미확인"} (${count})` }))];
  if (selected !== "all" && !options.some(({ value }) => value === selected)) options.push({ value: selected, label: `${data?.collaborations[0]?.brandName ?? "선택한 브랜드"} (0)` });
  return options;
}

function DetailView({ id, onBack, onSaved }: { id: number; onBack: () => void; onSaved: () => void }) {
  const { data, error, loading, reload, replace } = useCollaboration(id);
  const title = data ? displayTitle(data.admin.title || data.collected.title, data.brandName) : "소식 상세";
  useEffect(() => { document.title = `${title} — Neki Admin`; }, [title]);
  if (data) return <BrandNewsDetail detail={data} onBack={onBack} onSaved={(next) => { replace(next); onSaved(); }} />;
  // 없는 콜라보는 400 D-04 로 온다.
  const missing = error instanceof AdminApiError && error.code === "D-04";
  return <Card className="content-card">
    {error && !missing ? <AdminApiStatePanel error={error} onRetry={reload} /> : <Spin spinning={loading}><div className={styles.empty}>{!loading && <Empty description="소식을 찾을 수 없습니다."><Button onClick={onBack}>목록으로</Button></Empty>}</div></Spin>}
  </Card>;
}
