import { App, Button, DatePicker, Form, Input, Radio, Space, Switch, Typography } from "antd";
import dayjs from "dayjs";
import { useState } from "react";
import { updateCollaboration, type CollaborationDetail } from "../api/collaboration-api";
import { EXCERPT_MAX, findDraftError, formatPeriod, sameAdminValues, TITLE_MAX, toAdminValues, toDraft, type CollaborationDraft, type PeriodMode } from "../model/collaboration";
import styles from "./BrandNewsScreen.module.css";

const { Text } = Typography;
const DATE_FORMAT = "YYYY-MM-DD";
const toDay = (value: string | null) => value ? dayjs(value, DATE_FORMAT) : null;

/** 관리자 값 전체를 한 번에 저장한다. 빈 제목·본문과 "수집한 기간"은 수집 값으로 되돌린다. */
export function CollaborationEditor({ detail, onSaved }: { detail: CollaborationDetail; onSaved: (next: CollaborationDetail) => void }) {
  const { message } = App.useApp();
  const original = toDraft(detail);
  const [draft, setDraft] = useState<CollaborationDraft>(original);
  const [saving, setSaving] = useState(false);
  const dirty = !sameAdminValues(toAdminValues(draft), toAdminValues(original));
  const { collected } = detail;

  const save = async () => {
    const draftError = findDraftError(draft);
    if (draftError) { message.warning(draftError); return; }
    setSaving(true);
    try {
      const next = await updateCollaboration(detail.id, toAdminValues(draft));
      message.success("저장했습니다.");
      onSaved(next);
    } catch (error) {
      message.error(error instanceof Error ? error.message : "저장하지 못했습니다.");
    } finally {
      setSaving(false);
    }
  };

  return <Form layout="vertical" requiredMark={false} className={styles.editor} onFinish={save}>
    <div className="support-control">
      <Text strong>앱에서 숨김</Text>
      <Switch checked={draft.hidden} onChange={(hidden) => setDraft({ ...draft, hidden })} checkedChildren="숨김" unCheckedChildren="노출" aria-label="앱에서 숨김" />
    </div>
    <Form.Item label="제목" extra={<>수집 값: {collected.title ?? "없음"}</>}>
      <Input value={draft.title} maxLength={TITLE_MAX} showCount allowClear placeholder={collected.title ?? "비우면 수집한 제목"} onChange={(event) => setDraft({ ...draft, title: event.target.value })} />
    </Form.Item>
    <Form.Item label="본문" extra="비우면 수집한 본문을 씁니다.">
      <Input.TextArea value={draft.excerpt} maxLength={EXCERPT_MAX} autoSize={{ minRows: 3, maxRows: 12 }} allowClear placeholder={collected.excerpt ?? "비우면 수집한 본문"} onChange={(event) => setDraft({ ...draft, excerpt: event.target.value })} />
    </Form.Item>
    <Form.Item label="기간" extra={<>수집 값: {formatPeriod(collected.startDate, collected.endDate, "collected")}</>}>
      <Radio.Group value={draft.periodMode} onChange={(event) => setDraft({ ...draft, periodMode: event.target.value as PeriodMode })} options={[{ value: "collected", label: "수집한 기간" }, { value: "custom", label: "직접 지정" }]} />
      {draft.periodMode === "custom" && <Space className={styles.periodInputs} wrap>
        <DatePicker aria-label="시작일" placeholder="시작일 없음" value={toDay(draft.startDate)} onChange={(value) => setDraft({ ...draft, startDate: value ? value.format(DATE_FORMAT) : null })} />
        <Text type="secondary">~</Text>
        <DatePicker aria-label="종료일" placeholder="종료일 없음(상시)" value={toDay(draft.endDate)} onChange={(value) => setDraft({ ...draft, endDate: value ? value.format(DATE_FORMAT) : null })} />
      </Space>}
    </Form.Item>
    <Space>
      <Button onClick={() => setDraft(original)} disabled={!dirty || saving}>되돌리기</Button>
      <Button type="primary" htmlType="submit" loading={saving} disabled={!dirty}>저장</Button>
    </Space>
  </Form>;
}
