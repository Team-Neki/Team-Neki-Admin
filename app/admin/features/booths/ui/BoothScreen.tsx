"use client";

import { App, Button, Card, Select, Table, Tabs, Tag, type TableProps } from "antd";
import { useState } from "react";
import { AdminApiStatePanel } from "../../../shared/ui/AdminApiStatePanel";
import { AdminPageHeader } from "../../../shared/ui/AdminPageHeader";
import { clickableRow } from "../../../shared/ui/clickable-row";
import { FIRST_PAGE, serverPagination } from "../../../shared/ui/server-pagination";
import type { ManualBooth } from "../api/manual-booth-api";
import { tabAfterSave, type BoothTab } from "../model/booth-list";
import { brandName, validateDraft, type ManualBoothDraft } from "../model/manual-booth";
import { useBrandOptions } from "../model/useBrandOptions";
import { useManualBoothMutations } from "../model/useManualBoothMutations";
import { useManualBooths } from "../model/useManualBooths";
import { AllBoothsTab } from "./AllBoothsTab";
import { ManualBoothEditor } from "./ManualBoothEditor";

// 지도·검색은 다음 Workflow 수집 때 반영된다.
const SYNC_NOTE = "지도·검색에는 다음 동기화 후 반영됩니다.";

/** onOpenBrand 는 브랜드 관리 화면으로 가서 그 브랜드를 보여 준다. */
export function BoothScreen({ onOpenBrand }: { onOpenBrand: (brandName: string) => void }) {
  const { message, modal } = App.useApp();
  const [tab, setTab] = useState<BoothTab>("all");
  const [brandId, setBrandId] = useState<number>();
  const [paging, setPaging] = useState(FIRST_PAGE);
  const [editor, setEditor] = useState<ManualBooth | "new">();
  const booths = useManualBooths(brandId, paging);
  const brandOptions = useBrandOptions();
  const { brands, loading: brandsLoading, error: brandsError, reload: reloadBrands } = brandOptions;
  const { saving, save, remove, load } = useManualBoothMutations();
  const rows = booths.data?.manualPhotoBooths ?? [];
  const error = booths.error ?? brandsError;

  // 편집 팝업은 목록 위에 뜨므로 열 때 탭을 바꾸지 않는다. 닫으면 열기 전 탭·필터·페이지 그대로다.
  const openNew = () => setEditor("new");
  // 응답을 기다리는 사이 다른 편집기를 열었으면 덮어쓰지 않는다.
  const editFromAll = (id: number) => load(id).then(
    (booth) => { setEditor((current) => current ?? booth); },
    (loadError: Error) => { message.error(loadError.message); },
  );

  const closeEditor = (dirty: boolean) => {
    if (!dirty) { setEditor(undefined); return; }
    modal.confirm({ title: "저장하지 않고 나갈까요?", content: "변경한 부스 정보는 저장되지 않습니다.", okText: "나가기", cancelText: "계속 수정", onOk: () => setEditor(undefined) });
  };

  const submit = async (draft: ManualBoothDraft) => {
    const problem = validateDraft(draft);
    if (problem) { message.warning(problem); return; }
    const initial = editor === "new" ? undefined : editor;
    try {
      if (await save(initial, draft)) {
        message.success(`${initial ? "부스 정보를 수정했습니다." : "신규 부스를 등록했습니다."} ${SYNC_NOTE}`);
        booths.reload();
        setTab((current) => tabAfterSave(current, !initial));
      }
      setEditor(undefined);
    } catch (saveError) {
      message.error((saveError as Error).message);
    }
  };

  const confirmDelete = (booth: ManualBooth) => modal.confirm({
    title: "부스를 삭제할까요?",
    content: `${booth.branchName} · ${brandName(brands, booth.brandId)}`,
    okText: "삭제",
    okButtonProps: { danger: true },
    cancelText: "취소",
    onOk: () => remove(booth.id).then(() => {
      message.success(`부스를 삭제했습니다. ${SYNC_NOTE}`);
      setEditor(undefined);
      // 마지막 페이지의 마지막 행을 지우면 앞 페이지로 이동한다.
      if (rows.length === 1 && rows[0].id === booth.id && paging.page > 1) setPaging({ ...paging, page: paging.page - 1 });
      else booths.reload();
    }, (deleteError: Error) => { message.error(deleteError.message); }),
  });

  const columns: TableProps<ManualBooth>["columns"] = [
    { title: "부스", render: (_, booth) => <div className="table-primary-link table-primary-static"><strong>{booth.branchName}</strong><span>{brandName(brands, booth.brandId)}</span></div> },
    { title: "주소", dataIndex: "address", ellipsis: true },
    { title: "연락처", dataIndex: "phone", width: 140, render: (value: string | null) => value || "-" },
    { title: "지도 반영", dataIndex: "reflectedOnMap", width: 140, render: (value: boolean) => value ? <Tag color="green">반영됨</Tag> : <Tag>다음 동기화 대기</Tag> },
    { title: "최근 수정일", dataIndex: "updatedAt", width: 120, render: (value: string) => value.slice(0, 10) },
  ];

  return (
    <>
      <AdminPageHeader title="부스 관리" action={<Button type="primary" onClick={openNew}>신규 부스 등록</Button>} />
      <Tabs activeKey={tab} onChange={(key) => setTab(key as BoothTab)} className="page-tabs" items={[
        { key: "all", label: "전체 부스", children: <AllBoothsTab brandOptions={brandOptions} onEditManual={editFromAll} onOpenBrand={onOpenBrand} /> },
        { key: "manual", label: "수동 등록", children: (
          <Card className="content-card table-card">
            {error ? <AdminApiStatePanel error={error} onRetry={() => { booths.reload(); reloadBrands(); }} /> : <>
              <div className="toolbar">
                <Select
                  value={brandId ?? "all"}
                  loading={brandsLoading}
                  showSearch={{ optionFilterProp: "label" }}
                  aria-label="브랜드 필터"
                  style={{ maxWidth: 260 }}
                  onChange={(value) => { setBrandId(value === "all" ? undefined : Number(value)); setPaging({ ...paging, page: 1 }); }}
                  options={[{ label: "모든 브랜드", value: "all" }, ...brands.map((brand) => ({ label: brand.name, value: brand.id }))]}
                />
              </div>
              <Table
                rowKey="id"
                columns={columns}
                dataSource={rows}
                onRow={(booth) => clickableRow(() => setEditor(booth))}
                loading={booths.loading}
                scroll={{ x: 880 }}
                pagination={serverPagination(paging, booths.data?.totalCount, setPaging)}
              />
            </>}
          </Card>
        ) },
      ]} />
      {editor && (
        <ManualBoothEditor
          key={editor === "new" ? "new" : editor.id}
          brands={brands}
          brandsLoading={brandsLoading}
          initial={editor === "new" ? undefined : editor}
          saving={saving}
          onSubmit={submit}
          onCancel={closeEditor}
          onDelete={editor === "new" ? undefined : () => confirmDelete(editor)}
        />
      )}
    </>
  );
}
