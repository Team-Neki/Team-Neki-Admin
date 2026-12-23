import { Button, Card, Input, Select, Table, Tag, Typography, type TableProps } from "antd";
import { useState } from "react";
import { AdminApiStatePanel } from "../../../shared/ui/AdminApiStatePanel";
import { BooleanMark } from "../../../shared/ui/BooleanMark";
import { clickableRow } from "../../../shared/ui/clickable-row";
import { FIRST_PAGE, serverPagination } from "../../../shared/ui/server-pagination";
import type { Booth } from "../api/booth-api";
import { toBoothListQuery, type BoothFilters, type BoothSourceType } from "../model/booth-list";
import { useBooths } from "../model/useBooths";
import type { useBrandOptions } from "../model/useBrandOptions";

const { Text } = Typography;

const SOURCE_OPTIONS: Array<{ label: string; value: BoothSourceType | "all" }> = [
  { label: "모든 출처", value: "all" },
  { label: "수집", value: "COLLECTED" },
  { label: "수동", value: "MANUAL" },
];

type AllBoothsTabProps = {
  brandOptions: ReturnType<typeof useBrandOptions>;
  onEditManual: (manualBoothId: number) => void;
  onOpenBrand: (brandName: string) => void;
};

export function AllBoothsTab({ brandOptions, onEditManual, onOpenBrand }: AllBoothsTabProps) {
  const [filters, setFilters] = useState<BoothFilters>({ keyword: "" });
  const [paging, setPaging] = useState(FIRST_PAGE);
  const booths = useBooths(toBoothListQuery(filters, paging));
  const { brands, loading: brandsLoading, error: brandsError, reload: reloadBrands } = brandOptions;
  const error = booths.error ?? brandsError;
  const filter = (patch: Partial<BoothFilters>) => {
    setFilters((current) => ({ ...current, ...patch }));
    setPaging((current) => ({ ...current, page: 1 }));
  };

  const columns: TableProps<Booth>["columns"] = [
    // 브랜드명을 눌러도 행(수정 팝업)이 같이 열리지 않게 클릭을 멈춘다.
    { title: "브랜드", dataIndex: "brandName", width: 160, render: (value: string | null) => value === null
      ? <Text type="secondary">브랜드 없음</Text>
      : <Button type="link" size="small" className="inline-link" onClick={(event) => { event.stopPropagation(); onOpenBrand(value); }}>{value}</Button> },
    { title: "지점", dataIndex: "name", width: 220, render: (value: string) => <Text strong>{value}</Text> },
    { title: "주소", dataIndex: "address", ellipsis: true, render: (value: string | null) => value || "-" },
    { title: "출처", dataIndex: "sourceType", width: 80, render: (value: BoothSourceType) => value === "MANUAL" ? <Tag color="orange">수동</Tag> : <Tag>수집</Tag> },
    // 지점이 아니라 브랜드의 exposeToMap 이다. 브랜드 없는 지점은 false 로 오므로 따로 표시한다.
    { title: "브랜드 지도 표시", width: 130, align: "center", render: (_, booth) => booth.brandId === null ? <Text type="secondary">-</Text> : <BooleanMark value={booth.exposedOnMap} yesLabel="지도 표시" noLabel="지도 미표시" /> },
  ];

  return (
    <Card className="content-card table-card">
      <div className="toolbar">
        <Input.Search placeholder="지점명" allowClear aria-label="지점명 검색" onSearch={(keyword) => filter({ keyword })} />
        <Select
          value={filters.brandId ?? "all"}
          loading={brandsLoading}
          showSearch={{ optionFilterProp: "label" }}
          aria-label="브랜드 필터"
          onChange={(value) => filter({ brandId: value === "all" ? undefined : Number(value) })}
          options={[{ label: "모든 브랜드", value: "all" }, ...brands.map((brand) => ({ label: brand.name, value: brand.id }))]}
        />
        <Select<BoothSourceType | "all"> value={filters.sourceType ?? "all"} aria-label="출처 필터" onChange={(value) => filter({ sourceType: value === "all" ? undefined : value })} options={SOURCE_OPTIONS} />
      </div>
      {error ? <AdminApiStatePanel error={error} onRetry={() => { booths.reload(); reloadBrands(); }} /> : (
        <Table
          rowKey={(booth) => `${booth.platform}:${booth.idx}`}
          columns={columns}
          dataSource={booths.data?.photoBooths}
          // 수집 행은 고칠 수 없으므로 수동 행에만 클릭·호버를 단다.
          rowHoverable={false}
          onRow={({ sourceType, manualPhotoBoothId: id }) => sourceType === "MANUAL" && id !== null ? clickableRow(() => onEditManual(id)) : {}}
          loading={booths.loading}
          scroll={{ x: 940 }}
          pagination={serverPagination(paging, booths.data?.totalCount, setPaging)}
        />
      )}
    </Card>
  );
}
