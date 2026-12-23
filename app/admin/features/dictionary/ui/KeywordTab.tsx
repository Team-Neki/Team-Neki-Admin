import PlusOutlined from "@ant-design/icons/PlusOutlined";
import UploadOutlined from "@ant-design/icons/UploadOutlined";
import { App, Button, Card, Empty, Flex, Input, Select, Space, Table, Tag, Typography, type TableProps } from "antd";
import { useState } from "react";
import { AdminApiStatePanel } from "../../../shared/ui/AdminApiStatePanel";
import { FIRST_PAGE, serverPagination } from "../../../shared/ui/server-pagination";
import type { Category, KeywordItem } from "../api/dictionary-api";
import { CATEGORY_NAME_MAX, VARIANT_FIELDS, formatDateTime, type KeywordDraft } from "../model/dictionary";
import { useDictionaryActions } from "../model/useDictionaryActions";
import { useCategories, useKeywords } from "../model/useDictionaryQueries";
import { CsvUploadModal } from "./CsvUploadModal";
import { KeywordEditorModal } from "./KeywordEditorModal";
import { TextInputModal } from "./TextInputModal";

const { Text } = Typography;

const termTags = (terms: string[]) => terms.length
  ? <Space size={[4, 4]} wrap>{terms.map((term) => <Tag key={term}>{term}</Tag>)}</Space>
  : <Text type="secondary">-</Text>;

export function KeywordTab() {
  const { modal } = App.useApp();
  const categories = useCategories();
  const [activeId, setActiveId] = useState<number>();
  const [query, setQuery] = useState("");
  const [paging, setPaging] = useState(FIRST_PAGE);
  const [categoryModal, setCategoryModal] = useState<"add" | "rename">();
  const [editing, setEditing] = useState<KeywordItem | "new">();
  const [uploading, setUploading] = useState(false);
  const list = categories.data ?? [];
  // 선택한 카테고리가 사라졌으면 첫 카테고리를 보여준다.
  const active = list.find((category) => category.id === activeId) ?? list[0];
  const keywords = useKeywords(active?.id, query, paging);
  const rows = keywords.data?.keywords ?? [];
  // 열린 편집 모달은 지난 값을 들고 있으므로 닫고 목록부터 다시 읽는다.
  const actions = useDictionaryActions(() => {
    setEditing(undefined);
    setCategoryModal(undefined);
    keywords.reload();
    categories.reload();
  });

  const firstPage = () => setPaging((current) => ({ ...current, page: 1 }));
  const selectCategory = (id: number | undefined) => { setActiveId(id); firstPage(); };

  const submitCategory = async (name: string) => {
    const result = categoryModal === "rename" && active ? await actions.renameCategory(active.id, name) : await actions.addCategory(name);
    if (!result) return false;
    if (categoryModal === "add") selectCategory(result.data.id);
    categories.reload();
    return true;
  };

  const confirmDeleteCategory = (category: Category) => modal.confirm({
    title: `${category.name} 카테고리를 삭제할까요?`,
    okText: "삭제",
    okButtonProps: { danger: true },
    cancelText: "취소",
    onOk: async () => {
      if (!(await actions.removeCategory(category.id))) return;
      if (category.id === active?.id) selectCategory(undefined);
      categories.reload();
    },
  });

  const submitKeyword = async (keywordId: number | undefined, draft: KeywordDraft) => {
    if (!active || !(await actions.saveKeyword(active.id, keywordId, draft))) return false;
    keywords.reload();
    categories.reload();
    return true;
  };

  const confirmDeleteKeyword = (item: KeywordItem) => modal.confirm({
    title: `${item.keyword} 키워드를 삭제할까요?`,
    okText: "삭제",
    okButtonProps: { danger: true },
    cancelText: "취소",
    onOk: async () => {
      if (!(await actions.removeKeyword(item.id))) return;
      // 페이지의 마지막 행을 지우면 앞 페이지로 간다.
      if (rows.length === 1 && paging.page > 1) setPaging({ ...paging, page: paging.page - 1 });
      else keywords.reload();
      categories.reload();
    },
  });

  if (categories.error) return <AdminApiStatePanel error={categories.error} onRetry={categories.reload} />;

  const columns: TableProps<KeywordItem>["columns"] = [
    { title: "키워드", dataIndex: "keyword", width: 180, render: (value: string) => <Text strong>{value}</Text> },
    ...VARIANT_FIELDS.map(({ key, label }) => ({ title: label, dataIndex: key, render: termTags })),
    { title: "수정일", dataIndex: "updatedAt", width: 150, render: formatDateTime },
    { title: "작업", width: 116, render: (_, item) => <Space size={2}><Button type="link" size="small" onClick={() => setEditing(item)}>수정</Button><Button type="link" size="small" danger onClick={() => confirmDeleteKeyword(item)}>삭제</Button></Space> },
  ];

  return (
    <>
      <Flex gap={8} align="center" wrap style={{ marginBottom: 16 }}>
        <Select
          value={active?.id}
          loading={categories.loading}
          placeholder="카테고리"
          aria-label="카테고리"
          showSearch={{ optionFilterProp: "label" }}
          style={{ width: 260 }}
          onChange={selectCategory}
          options={list.map((category) => ({ value: category.id, label: `${category.name} (${category.keywordCount})` }))}
        />
        <Button onClick={() => setCategoryModal("add")}>추가</Button>
        <Button disabled={!active} onClick={() => setCategoryModal("rename")}>이름 수정</Button>
        <Button danger disabled={!active} onClick={() => active && confirmDeleteCategory(active)}>삭제</Button>
        <Button icon={<UploadOutlined />} style={{ marginLeft: "auto" }} onClick={() => setUploading(true)}>CSV 업로드</Button>
      </Flex>
      {active ? (
        <Card className="content-card table-card">
          <Flex gap={12} justify="space-between" wrap style={{ padding: "20px 20px 14px" }}>
            <Input.Search placeholder="키워드 또는 변형어" allowClear aria-label="키워드 검색" style={{ maxWidth: 420 }} onSearch={(value) => { setQuery(value); firstPage(); }} />
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setEditing("new")}>키워드 추가</Button>
          </Flex>
          {keywords.error ? <AdminApiStatePanel error={keywords.error} onRetry={keywords.reload} /> : (
            <Table
              rowKey="id"
              columns={columns}
              dataSource={rows}
              loading={keywords.loading}
              scroll={{ x: 900 }}
              locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={query.trim() ? "검색 조건에 맞는 키워드가 없습니다." : "등록된 키워드가 없습니다."} /> }}
              pagination={serverPagination(paging, keywords.data?.totalCount, setPaging)}
            />
          )}
        </Card>
      ) : !categories.loading && <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="카테고리가 없습니다." />}
      {categoryModal && (
        <TextInputModal
          title={categoryModal === "add" ? "카테고리 추가" : "카테고리 이름 수정"}
          label="이름"
          okText={categoryModal === "add" ? "추가" : "저장"}
          initialValue={categoryModal === "rename" ? active?.name : ""}
          required
          maxLength={CATEGORY_NAME_MAX}
          onSubmit={submitCategory}
          onClose={() => setCategoryModal(undefined)}
        />
      )}
      {uploading && (
        <CsvUploadModal
          onUpload={async (rows) => {
            const result = await actions.uploadKeywords(rows);
            if (result && !result.data.errors.length) { keywords.reload(); categories.reload(); }
            return result;
          }}
          onClose={() => setUploading(false)}
        />
      )}
      {editing && (
        <KeywordEditorModal
          key={editing === "new" ? "new" : editing.id}
          target={editing === "new" ? undefined : editing}
          onSubmit={(draft) => submitKeyword(editing === "new" ? undefined : editing.id, draft)}
          onClose={() => setEditing(undefined)}
        />
      )}
    </>
  );
}
