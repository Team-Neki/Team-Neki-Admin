"use client";

import CodeOutlined from "@ant-design/icons/CodeOutlined";
import PlusOutlined from "@ant-design/icons/PlusOutlined";
import { App, Button, Card, Empty, Image, Input, Select, Space, Table, Tooltip, Typography, type TableProps } from "antd";
import { useState } from "react";
import { adminImageUrl } from "../../../shared/api/admin-api-client";
import { AdminApiStatePanel } from "../../../shared/ui/AdminApiStatePanel";
import { AdminPageHeader } from "../../../shared/ui/AdminPageHeader";
import { clickableRow } from "../../../shared/ui/clickable-row";
import { BooleanMark } from "../../../shared/ui/BooleanMark";
import { FIRST_PAGE, serverPagination } from "../../../shared/ui/server-pagination";
import { deleteBrand, type BrandInfo } from "../api/brand-api";
import { toBrandListParams, type BrandFlagFilter } from "../model/brand-form";
import { useBrandList } from "../model/useBrandList";
import { BrandEditorModal } from "./BrandEditorModal";

const { Text } = Typography;

const SEARCH_LOCK_NOTE = "검색 중에는 QR·지도 필터를 쓸 수 없습니다.";
const QR_OPTIONS: Array<{ label: string; value: BrandFlagFilter }> = [
  { label: "QR 전체", value: "all" },
  { label: "QR 지원", value: "yes" },
  { label: "QR 미지원", value: "no" },
];
const MAP_OPTIONS: Array<{ label: string; value: BrandFlagFilter }> = [
  { label: "지도 전체", value: "all" },
  { label: "지도 표시", value: "yes" },
  { label: "지도 미표시", value: "no" },
];

/** initialKeyword 가 있으면 그 이름으로 검색한 상태로 연다(부스 관리에서 브랜드명을 눌렀을 때). */
export function BrandScreen({ onOpenQrParsing, initialKeyword = "" }: { onOpenQrParsing: () => void; initialKeyword?: string }) {
  const { message, modal } = App.useApp();
  const [keyword, setKeyword] = useState(initialKeyword);
  const [qr, setQr] = useState<BrandFlagFilter>("all");
  const [map, setMap] = useState<BrandFlagFilter>("all");
  const [paging, setPaging] = useState(FIRST_PAGE);
  const firstPage = () => setPaging((current) => ({ ...current, page: 1 }));
  const [editing, setEditing] = useState<BrandInfo | "new">();
  const { data, error, loading, reload } = useBrandList(toBrandListParams({ keyword, qr, map, ...paging }));
  // 검색 API 는 QR·지도 필터를 받지 않으므로 검색 중에는 필터를 잠근다.
  const searching = Boolean(keyword.trim());
  const filtersActive = qr !== "all" || map !== "all";

  const confirmDelete = (brand: BrandInfo) => modal.confirm({
    title: `${brand.name} 브랜드를 삭제할까요?`,
    okText: "삭제",
    okButtonProps: { danger: true },
    cancelText: "취소",
    onOk: async () => {
      try {
        await deleteBrand(brand.id);
        message.success("브랜드를 삭제했습니다.");
        setEditing(undefined);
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
    { title: "Android QR", width: 110, align: "center", render: (_, brand) => <BooleanMark value={brand.supportAndroidQr} yesLabel="Android QR 가능" noLabel="Android QR 불가" /> },
    { title: "iOS QR", width: 100, align: "center", render: (_, brand) => <BooleanMark value={brand.supportIosQr} yesLabel="iOS QR 가능" noLabel="iOS QR 불가" /> },
    { title: "지도 표시", width: 100, align: "center", render: (_, brand) => <BooleanMark value={brand.exposeToMap} yesLabel="지도 표시" noLabel="지도 미표시" /> },
    { title: "최근 수정일", dataIndex: "updatedAt", width: 130, responsive: ["lg"] },
  ];

  return (
    <>
      <AdminPageHeader title="브랜드 관리" action={<Space className="page-heading-actions" wrap><Button icon={<CodeOutlined />} onClick={onOpenQrParsing}>QR 파싱 로직</Button><Button type="primary" icon={<PlusOutlined />} onClick={() => setEditing("new")}>신규 브랜드</Button></Space>} />
      <Card className="content-card table-card">
        <div className="toolbar">
          <Input.Search defaultValue={initialKeyword} placeholder="브랜드명 또는 코드" allowClear aria-label="브랜드 검색" onSearch={(value) => { setKeyword(value); firstPage(); }} />
          {/* 비활성 Select 는 마우스 이벤트를 받지 않으므로 툴팁을 감싼 span 에 단다. */}
          <Tooltip title={searching ? SEARCH_LOCK_NOTE : undefined}>
            <span><Select<BrandFlagFilter> value={qr} options={QR_OPTIONS} disabled={searching} aria-label="QR 지원 필터" style={{ width: "100%" }} onChange={(value) => { setQr(value); firstPage(); }} /></span>
          </Tooltip>
          <Tooltip title={searching ? SEARCH_LOCK_NOTE : undefined}>
            <span><Select<BrandFlagFilter> value={map} options={MAP_OPTIONS} disabled={searching} aria-label="지도 표시 필터" style={{ width: "100%" }} onChange={(value) => { setMap(value); firstPage(); }} /></span>
          </Tooltip>
        </div>
        {error ? <AdminApiStatePanel error={error} onRetry={reload} /> : <>
          <div className="result-summary">{data && <Text strong>{data.brandCounts}개 브랜드</Text>}</div>
          <Table
            rowKey="id"
            columns={columns}
            dataSource={data?.brandInfos}
            onRow={(brand) => clickableRow(() => setEditing(brand))}
            loading={loading}
            scroll={{ x: 760 }}
            locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={searching || filtersActive ? "검색 조건에 맞는 브랜드가 없습니다." : "등록된 브랜드가 없습니다."} /> }}
            pagination={serverPagination(paging, data?.brandCounts, setPaging)}
          />
        </>}
      </Card>
      {editing && <BrandEditorModal key={editing === "new" ? "new" : editing.id} target={editing === "new" ? undefined : editing} onClose={() => setEditing(undefined)} onSaved={() => { setEditing(undefined); reload(); }} onDelete={editing === "new" ? undefined : () => confirmDelete(editing)} />}
    </>
  );
}
