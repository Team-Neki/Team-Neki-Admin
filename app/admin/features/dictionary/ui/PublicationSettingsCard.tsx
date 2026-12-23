import { Button, Card, Flex, Form, Input, Select, Switch, Typography } from "antd";
import { useState } from "react";
import type { Publication, PublicationSettings } from "../api/dictionary-api";
import { formatDateTime, toSettingsPatch } from "../model/dictionary";

const { Text } = Typography;

// 서버는 1~1440분을 받는다.
const INTERVAL_OPTIONS = [
  { value: 1, label: "1분" },
  { value: 5, label: "5분" },
  { value: 10, label: "10분" },
  { value: 30, label: "30분" },
  { value: 60, label: "1시간" },
  { value: 180, label: "3시간" },
  { value: 360, label: "6시간" },
  { value: 720, label: "12시간" },
  { value: 1440, label: "1일" },
];

type PublicationSettingsCardProps = {
  publication: Publication;
  onSave: (patch: Partial<PublicationSettings>) => Promise<unknown>;
};

/** 저장한 설정이 다시 내려오면 화면이 key 를 바꿔 입력값을 서버 값으로 초기화한다. */
export function PublicationSettingsCard({ publication, onSave }: PublicationSettingsCardProps) {
  const [draft, setDraft] = useState<PublicationSettings>(publication);
  const [saving, setSaving] = useState(false);
  const patch = toSettingsPatch(publication, draft);
  // API 로 목록에 없는 주기를 넣었으면 그 값도 선택지에 보여준다.
  const current = publication.scheduleIntervalMinutes;
  const intervalOptions = INTERVAL_OPTIONS.some((option) => option.value === current) ? INTERVAL_OPTIONS : [...INTERVAL_OPTIONS, { value: current, label: `${current}분` }];

  const save = async () => {
    if (!patch) return;
    setSaving(true);
    await onSave(patch);
    setSaving(false);
  };

  return (
    <Card className="content-card" title="발행 설정" extra={<Button type="primary" disabled={!patch} loading={saving} onClick={save}>저장</Button>}>
      <Form layout="vertical" requiredMark={false}>
        <Flex gap={16} wrap>
          <Form.Item label="S3 경로" style={{ flex: "1 1 280px" }}>
            <Input value={draft.s3Prefix} placeholder="search/dictionary" aria-label="S3 경로" onChange={(event) => setDraft({ ...draft, s3Prefix: event.target.value })} />
          </Form.Item>
          <Form.Item label="스케줄">
            <Switch checked={draft.scheduleEnabled} aria-label="스케줄" onChange={(scheduleEnabled) => setDraft({ ...draft, scheduleEnabled })} />
          </Form.Item>
          <Form.Item label="주기">
            <Select value={draft.scheduleIntervalMinutes} options={intervalOptions} aria-label="주기" style={{ width: 120 }} onChange={(scheduleIntervalMinutes) => setDraft({ ...draft, scheduleIntervalMinutes })} />
          </Form.Item>
        </Flex>
      </Form>
      <Text type="secondary">마지막 스케줄 실행 {publication.lastScheduledAt ? formatDateTime(publication.lastScheduledAt) : "-"}</Text>
    </Card>
  );
}
