"use client";

import { App, Button, Card, Select, Space, Table, type TableProps } from "antd";
import { useState } from "react";
import { AdminApiStatePanel } from "../../../shared/ui/AdminApiStatePanel";
import { AdminPageHeader } from "../../../shared/ui/AdminPageHeader";
import { FIRST_PAGE, serverPagination } from "../../../shared/ui/server-pagination";
import type { ManualBooth } from "../api/manual-booth-api";
import { brandName, validateDraft, type ManualBoothDraft } from "../model/manual-booth";
import { useBrandOptions } from "../model/useBrandOptions";
import { useManualBoothMutations } from "../model/useManualBoothMutations";
import { useManualBooths } from "../model/useManualBooths";
import { ManualBoothEditor } from "./ManualBoothEditor";

// 지도·검색은 다음 Workflow 수집 때 반영된다.
const SYNC_NOTE = "지도·검색에는 다음 동기화 후 반영됩니다.";

export function ManualBoothScreen() {
  const { message, modal } = App.useApp();
  const [brandId, setBrandId] = useState<number>();
  const [paging, setPaging] = useState(FIRST_PAGE);
  const [editor, setEditor] = useState<ManualBooth | "new">();
  const booths = useManualBooths(brandId, paging);
  const { brands, loading: brandsLoading, error: brandsError, reload: reloadBrands } = useBrandOptions();
  const { saving, save, remove } = useManualBoothMutations();
  const rows = booths.data?.manualPhotoBooths ?? [];
  const error = booths.error ?? brandsError;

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
      // 마지막 페이지의 마지막 행을 지우면 앞 페이지로 이동한다.
      if (rows.length === 1 && paging.page > 1) setPaging({ ...paging, page: paging.page - 1 });
      else booths.reload();
    }, (deleteError: Error) => { message.error(deleteError.message); }),
  });

  if (editor) {
    return <ManualBoothEditor brands={brands} brandsLoading={brandsLoading} initial={editor === "new" ? undefined : editor} saving={saving} onSubmit={submit} onCancel={closeEditor} />;
  }

  const columns: TableProps<ManualBooth>["columns"] = [
    { title: "부스", render: (_, booth) => <div className="table-primary-link table-primary-static"><strong>{booth.branchName}</strong><span>{brandName(brands, booth.brandId)}</span></div> },
    { title: "주소", dataIndex: "address", ellipsis: true },
    { title: "연락처", dataIndex: "phone", width: 140, render: (value: string | null) => value || "-" },
    { title: "최근 수정일", dataIndex: "updatedAt", width: 120, render: (value: string) => value.slice(0, 10) },
    { title: "작업", width: 116, render: (_, booth) => <Space size={2}><Button type="link" size="small" onClick={() => setEditor(booth)}>수정</Button><Button type="link" size="small" danger onClick={() => confirmDelete(booth)}>삭제</Button></Space> },
  ];

  return (
    <>
      <AdminPageHeader title="부스 관리" action={<Button type="primary" onClick={() => setEditor("new")}>신규 부스 등록</Button>} />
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
            loading={booths.loading}
            scroll={{ x: 860 }}
            pagination={serverPagination(paging, booths.data?.totalCount, setPaging)}
          />
        </>}
      </Card>
    </>
  );
}
