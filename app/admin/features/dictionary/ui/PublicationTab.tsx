import PlusOutlined from "@ant-design/icons/PlusOutlined";
import { App, Button, Card, Descriptions, Flex, Table, Tag, Typography, type TableProps } from "antd";
import { useState } from "react";
import { AdminApiStatePanel } from "../../../shared/ui/AdminApiStatePanel";
import { FIRST_PAGE, serverPagination } from "../../../shared/ui/server-pagination";
import type { HistoryItem, VersionItem } from "../api/dictionary-api";
import { HISTORY_ACTION_LABELS, formatDateTime, publishActionLabel } from "../model/dictionary";
import { useDictionaryActions } from "../model/useDictionaryActions";
import { usePublication, usePublicationHistory, useVersions } from "../model/useDictionaryQueries";
import { PublicationSettingsCard } from "./PublicationSettingsCard";
import { TextInputModal } from "./TextInputModal";

const { Text } = Typography;

const orDash = (value: string | null) => value ?? "-";

const historyColumns: TableProps<HistoryItem>["columns"] = [
  { title: "시각", dataIndex: "createdAt", width: 150, render: formatDateTime },
  { title: "동작", dataIndex: "action", width: 80, render: (value: HistoryItem["action"]) => HISTORY_ACTION_LABELS[value] },
  { title: "버전", dataIndex: "version", width: 70, render: (value: number) => `v${value}` },
  { title: "결과", dataIndex: "result", width: 80, render: (value: HistoryItem["result"]) => value === "SUCCESS" ? <Tag color="green">성공</Tag> : <Tag color="red">실패</Tag> },
  { title: "실행자", dataIndex: "actor", width: 160, render: (value: string | null, item) => value ?? (item.action === "SCHEDULED" ? "스케줄" : "-") },
  { title: "S3 키", dataIndex: "s3Key", ellipsis: true },
  { title: "메시지", dataIndex: "message", ellipsis: true, render: orDash },
];

export function PublicationTab() {
  const { modal } = App.useApp();
  const actions = useDictionaryActions();
  const publication = usePublication();
  const [versionPaging, setVersionPaging] = useState(FIRST_PAGE);
  const [historyPaging, setHistoryPaging] = useState(FIRST_PAGE);
  const versions = useVersions(versionPaging);
  const history = usePublicationHistory(historyPaging);
  const [creating, setCreating] = useState(false);
  const current = publication.data;
  const active = current?.activeVersion ?? null;

  const confirmPublish = (item: VersionItem) => {
    const label = publishActionLabel(item.version, active?.version);
    modal.confirm({
      title: label === "롤백" ? `v${item.version} 버전으로 롤백할까요?` : `v${item.version} 버전을 ${label}할까요?`,
      okText: label,
      cancelText: "취소",
      onOk: async () => {
        await actions.publish(item.version, label);
        // 실패도 이력에 남으므로 결과와 관계없이 다시 읽는다.
        publication.reload();
        versions.reload();
        history.reload();
      },
    });
  };

  const submitVersion = async (note: string) => {
    if (!(await actions.createVersion(note))) return false;
    setVersionPaging((paging) => ({ ...paging, page: 1 }));
    versions.reload();
    return true;
  };

  if (publication.error) return <AdminApiStatePanel error={publication.error} onRetry={publication.reload} />;

  const versionColumns: TableProps<VersionItem>["columns"] = [
    { title: "버전", dataIndex: "version", width: 80, render: (value: number) => <Text strong>v{value}</Text> },
    { title: "메모", dataIndex: "note", render: orDash },
    { title: "크기", dataIndex: "sizeBytes", width: 100, render: (value: number) => `${(value / 1024).toFixed(1)} KB` },
    { title: "만든 사람", dataIndex: "createdBy", width: 160, render: orDash },
    { title: "만든 시각", dataIndex: "createdAt", width: 150, render: formatDateTime },
    { title: "상태", dataIndex: "active", width: 80, render: (value: boolean) => value && <Tag color="green">활성</Tag> },
    { title: "작업", width: 100, render: (_, item) => <Button type="link" size="small" onClick={() => confirmPublish(item)}>{publishActionLabel(item.version, active?.version)}</Button> },
  ];

  return (
    <Flex vertical gap={16}>
      {current ? (
        <>
          <PublicationSettingsCard
            key={JSON.stringify([current.s3Prefix, current.scheduleEnabled, current.scheduleIntervalMinutes])}
            publication={current}
            onSave={async (patch) => { if (await actions.saveSettings(patch)) publication.reload(); }}
          />
          <Card className="content-card" title="활성 버전">
            {active ? (
              <Descriptions size="small" column={{ xs: 1, md: 3 }} items={[
                { key: "version", label: "버전", children: `v${active.version}` },
                { key: "s3Key", label: "S3 키", children: orDash(active.s3Key) },
                { key: "checksum", label: "체크섬", children: <Text code>{active.checksum.slice(0, 12)}</Text> },
              ]} />
            ) : <Text type="secondary">발행된 버전 없음</Text>}
          </Card>
        </>
      ) : <Card className="content-card" loading />}
      <Card className="content-card table-card" title="버전" extra={<Button type="primary" icon={<PlusOutlined />} onClick={() => setCreating(true)}>버전 만들기</Button>}>
        {versions.error ? <AdminApiStatePanel error={versions.error} onRetry={versions.reload} /> : (
          <Table rowKey="id" columns={versionColumns} dataSource={versions.data?.versions} loading={versions.loading} scroll={{ x: 820 }} pagination={serverPagination(versionPaging, versions.data?.totalCount, setVersionPaging)} />
        )}
      </Card>
      <Card className="content-card table-card" title="발행 이력">
        {history.error ? <AdminApiStatePanel error={history.error} onRetry={history.reload} /> : (
          <Table rowKey="id" columns={historyColumns} dataSource={history.data?.history} loading={history.loading} scroll={{ x: 1000 }} pagination={serverPagination(historyPaging, history.data?.totalCount, setHistoryPaging)} />
        )}
      </Card>
      {creating && <TextInputModal title="버전 만들기" label="메모" okText="만들기" onSubmit={submitVersion} onClose={() => setCreating(false)} />}
    </Flex>
  );
}
