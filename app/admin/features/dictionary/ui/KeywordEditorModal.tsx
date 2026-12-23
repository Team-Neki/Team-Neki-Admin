import { App, Form, Input, Modal, Select } from "antd";
import { useState } from "react";
import type { KeywordItem } from "../api/dictionary-api";
import { EMPTY_KEYWORD_DRAFT, TERM_MAX, VARIANT_FIELDS, toKeywordDraft, type KeywordDraft } from "../model/dictionary";

type KeywordEditorModalProps = {
  target?: KeywordItem;
  onSubmit: (draft: KeywordDraft) => Promise<boolean>;
  onClose: () => void;
};

/** target 이 없으면 신규 등록. 저장에 실패하면 서버 메시지를 띄우고 모달을 유지한다. */
export function KeywordEditorModal({ target, onSubmit, onClose }: KeywordEditorModalProps) {
  const { modal } = App.useApp();
  const [original] = useState(() => target ? toKeywordDraft(target) : EMPTY_KEYWORD_DRAFT);
  const [draft, setDraft] = useState(original);
  const [saving, setSaving] = useState(false);
  const dirty = JSON.stringify(draft) !== JSON.stringify(original);

  const close = () => {
    if (!dirty) { onClose(); return; }
    modal.confirm({ title: "변경 내용을 버릴까요?", okText: "버리기", cancelText: "계속 수정", onOk: onClose });
  };
  const save = async () => {
    setSaving(true);
    const ok = await onSubmit(draft);
    setSaving(false);
    if (ok) onClose();
  };

  return (
    <Modal
      open
      title={target ? "키워드 수정" : "키워드 추가"}
      okText={target ? "저장" : "추가"}
      cancelText="취소"
      okButtonProps={{ disabled: !draft.keyword.trim() }}
      confirmLoading={saving}
      onOk={save}
      onCancel={close}
    >
      <Form layout="vertical" requiredMark={false}>
        <Form.Item label="키워드" required>
          <Input value={draft.keyword} maxLength={TERM_MAX} aria-label="키워드" onChange={(event) => setDraft({ ...draft, keyword: event.target.value })} />
        </Form.Item>
        {/* 목록 없이 입력한 값만 태그로 남긴다. Enter 나 포커스 이동으로 추가된다. */}
        {VARIANT_FIELDS.map(({ key, label }) => (
          <Form.Item key={key} label={label}>
            <Select mode="tags" open={false} value={draft[key]} aria-label={label} placeholder="입력 후 Enter" onChange={(values: string[]) => setDraft({ ...draft, [key]: values })} />
          </Form.Item>
        ))}
      </Form>
    </Modal>
  );
}
