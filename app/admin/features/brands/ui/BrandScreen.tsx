"use client";

import CodeOutlined from "@ant-design/icons/CodeOutlined";
import PlusOutlined from "@ant-design/icons/PlusOutlined";
import ReloadOutlined from "@ant-design/icons/ReloadOutlined";
import { App, Button, Card, Checkbox, Empty, Image, Input, Space, Table, Typography, type TableProps } from "antd";
import { useState } from "react";
import { adminImageUrl } from "../../../shared/api/admin-api-client";
import { AdminApiStatePanel } from "../../../shared/ui/AdminApiStatePanel";
import { AdminPageHeader } from "../../../shared/ui/AdminPageHeader";
import { FIRST_PAGE, serverPagination } from "../../../shared/ui/server-pagination";
import { deleteBrand, type BrandInfo } from "../api/brand-api";
import { toBrandListParams, type BrandMapFilter, type BrandQrFilter } from "../model/brand-form";
import { useBrandList } from "../model/useBrandList";
import { BrandEditorModal } from "./BrandEditorModal";

const { Text, Title } = Typography;

function BrandBooleanMark({ value, yesLabel, noLabel }: { value: boolean; yesLabel: string; noLabel: string }) {
  return <span className={`brand-boolean-mark ${value ? "is-yes" : "is-no"}`} aria-label={value ? yesLabel : noLabel}>{value ? "O" : "X"}</span>;
}

const qrFilterOptions = [
  { value: "supported" as const, label: <BrandBooleanMark value yesLabel="QR 지원" noLabel="QR 미지원" /> },
  { value: "unsupported" as const, label: <BrandBooleanMark value={false} yesLabel="QR 지원" noLabel="QR 미지원" /> },
];
const mapFilterOptions = [
  { value: "visible" as const, label: <BrandBooleanMark value yesLabel="지도 표시" noLabel="지도 미표시" /> },
  { value: "hidden" as const, label: <BrandBooleanMark value={false} yesLabel="지도 표시" noLabel="지도 미표시" /> },
];

export function BrandScreen({ onOpenQrParsing }: { onOpenQrParsing: () => void }) {
  const { message, modal } = App.useApp();
  const [keyword, setKeyword] = useState("");
  const [qrFilters, setQrFilters] = useState<BrandQrFilter[]>([]);
  const [mapFilters, setMapFilters] = useState<BrandMapFilter[]>([]);
  const [paging, setPaging] = useState(FIRST_PAGE);
  const firstPage = () => setPaging((current) => ({ ...current, page: 1 }));
  const [editing, setEditing] = useState<BrandInfo | "new">();
  const { data, error, loading, reload } = useBrandList(toBrandListParams({ keyword, qrFilters, mapFilters, ...paging }));
  // 검색 API 는 QR·지도 필터를 받지 않으므로 검색 중에는 필터를 잠근다.
  const searching = Boolean(keyword.trim());
  const filtersActive = Boolean(qrFilters.length || mapFilters.length);

  const resetFilters = () => { setQrFilters([]); setMapFilters([]); firstPage(); };
  const confirmDelete = (brand: BrandInfo) => modal.confirm({
    title: `${brand.name} 브랜드를 삭제할까요?`,
    okText: "삭제",
    okButtonProps: { danger: true },
    cancelText: "취소",
    onOk: async () => {
      try {
        await deleteBrand(brand.id);
        message.success("브랜드를 삭제했습니다.");
        // 페이지의 마지막 행을 지우면 앞 페이지로 간다. 페이지가 바뀌면 목록을 다시 읽는다.
        if (paging.page > 1 && data?.brandInfos.length === 1) setPaging({ ...paging, page: paging.page - 1 });
        else reload();
      } catch (deleteError) {
        message.error(deleteError instanceof Error ? deleteError.message : "브랜드를 삭제하지 못했습니다.");
      }
    },
  });

  const columns: TableProps<BrandInfo>["columns"] = [
    { title: "로고", dataIndex: "storageKey", width: 72, render: (value: string | null, brand) => value ? <Image src={adminImageUrl(value)} alt={brand.name} width={40} height={40} preview={false} styles={{ image: { objectFit: "contain" } }} /> : <Text type="secondary">-</Text> },
    { title: "브랜드", render: (_, brand) => <div className="table-primary-link table-primary-static"><strong>{brand.name}</strong><span>{brand.code}</span></div> },
    { title: "Android QR", width: 110, align: "center", render: (_, brand) => <BrandBooleanMark value={brand.supportAndroidQr} yesLabel="Android QR 가능" noLabel="Android QR 불가" /> },
    { title: "iOS QR", width: 100, align: "center", render: (_, brand) => <BrandBooleanMark value={brand.supportIosQr} yesLabel="iOS QR 가능" noLabel="iOS QR 불가" /> },
    { title: "지도 표시", width: 100, align: "center", render: (_, brand) => <BrandBooleanMark value={brand.exposeToMap} yesLabel="지도 표시" noLabel="지도 미표시" /> },
    { title: "최근 수정일", dataIndex: "updatedAt", width: 130, responsive: ["lg"] },
    { title: "작업", width: 120, render: (_, brand) => <Space size={0}><Button type="link" size="small" onClick={() => setEditing(brand)}>수정</Button><Button type="link" size="small" danger onClick={() => confirmDelete(brand)}>삭제</Button></Space> },
  ];

  return (
    <>
      <AdminPageHeader title="브랜드 관리" action={<Space className="page-heading-actions" wrap><Button icon={<CodeOutlined />} onClick={onOpenQrParsing}>QR 파싱 로직</Button><Button type="primary" icon={<PlusOutlined />} onClick={() => setEditing("new")}>신규 브랜드</Button></Space>} />
      <Card className="content-card brand-filter-card">
        <div className="brand-filter-heading">
          <Title level={3}>브랜드 필터</Title>
          <Button type="text" size="small" icon={<ReloadOutlined />} className={`brand-filter-reset ${filtersActive ? "" : "is-placeholder"}`} disabled={!filtersActive} aria-hidden={!filtersActive} tabIndex={filtersActive ? 0 : -1} onClick={resetFilters}>초기화</Button>
        </div>
        <div className="brand-filter-rows">
          <div className="brand-filter-row">
            <Text strong>QR 지원</Text>
            <Checkbox.Group<BrandQrFilter> name="brand-qr-filter" value={qrFilters} options={qrFilterOptions} disabled={searching} aria-label="QR 지원 필터" onChange={(values) => { setQrFilters(values); firstPage(); }} />
          </div>
          <div className="brand-filter-row">
            <Text strong>지도 표시</Text>
            <Checkbox.Group<BrandMapFilter> name="brand-map-filter" value={mapFilters} options={mapFilterOptions} disabled={searching} aria-label="지도 표시 필터" onChange={(values) => { setMapFilters(values); firstPage(); }} />
          </div>
        </div>
      </Card>
      <Card className="content-card table-card">
        <div className="brand-search-bar">
          <Input.Search placeholder="브랜드명 또는 코드" allowClear aria-label="브랜드 검색" onSearch={(value) => { setKeyword(value); firstPage(); }} />
        </div>
        {error ? <AdminApiStatePanel error={error} onRetry={reload} /> : <>
          <div className="result-summary">{data && <Text strong>{data.brandCounts}개 브랜드</Text>}</div>
          <Table
            rowKey="id"
            columns={columns}
            dataSource={data?.brandInfos}
            loading={loading}
            scroll={{ x: 760 }}
            locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={searching || filtersActive ? "검색 조건에 맞는 브랜드가 없습니다." : "등록된 브랜드가 없습니다."} /> }}
            pagination={serverPagination(paging, data?.brandCounts, setPaging)}
          />
        </>}
      </Card>
      {editing && <BrandEditorModal key={editing === "new" ? "new" : editing.id} target={editing === "new" ? undefined : editing} onClose={() => setEditing(undefined)} onSaved={() => { setEditing(undefined); reload(); }} />}
    </>
  );
}
