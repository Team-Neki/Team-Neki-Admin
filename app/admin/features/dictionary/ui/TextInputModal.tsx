import { Form, Input, Modal } from "antd";
import { useState } from "react";

type TextInputModalProps = {
  title: string;
  label: string;
  okText: string;
  initialValue?: string;
  required?: boolean;
  maxLength?: number;
  onSubmit: (value: string) => Promise<boolean>;
  onClose: () => void;
};

/** 카테고리 이름·버전 메모처럼 한 줄만 받는 모달. 성공하면 닫고 실패하면 입력을 유지한다. */
export function TextInputModal({ title, label, okText, initialValue = "", required = false, maxLength, onSubmit, onClose }: TextInputModalProps) {
  const [value, setValue] = useState(initialValue);
  const [saving, setSaving] = useState(false);
  const blocked = required && !value.trim();

  const submit = async () => {
    if (blocked || saving) return;
    setSaving(true);
    const ok = await onSubmit(value);
    setSaving(false);
    if (ok) onClose();
  };

  return (
    <Modal open title={title} okText={okText} cancelText="취소" okButtonProps={{ disabled: blocked }} confirmLoading={saving} onOk={submit} onCancel={onClose}>
      <Form layout="vertical" requiredMark={false}>
        <Form.Item label={label} required={required}>
          <Input value={value} maxLength={maxLength} showCount={Boolean(maxLength)} aria-label={label} onChange={(event) => setValue(event.target.value)} onPressEnter={submit} />
        </Form.Item>
      </Form>
    </Modal>
  );
}
