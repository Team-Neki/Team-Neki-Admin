import UploadOutlined from "@ant-design/icons/UploadOutlined";
import { App, Button, Flex, Form, Image, Input, Modal, Space, Switch, Typography, Upload } from "antd";
import { useState } from "react";
import { adminImageUrl } from "../../../shared/api/admin-api-client";
import { ADMIN_IMAGE_CONTENT_TYPE } from "../../../shared/api/media-upload";
import type { BrandInfo } from "../api/brand-api";
import { EMPTY_BRAND_DRAFT, findDraftError, toBrandDraft, type BrandDraft } from "../model/brand-form";
import { saveBrand } from "../model/save-brand";

const { Text } = Typography;

const FLAG_FIELDS = [
  { key: "supportAndroidQr", label: "Android QR 지원" },
  { key: "supportIosQr", label: "iOS QR 지원" },
  { key: "exposeToMap", label: "지도에 브랜드 표시" },
] as const;

type PickedLogo = { file: File; preview: string };

type BrandEditorModalProps = {
  target?: BrandInfo;
  onClose: () => void;
  onSaved: () => void;
  /** 수정일 때만 팝업 왼쪽 아래에 삭제 버튼을 둔다. 확인과 서버 오류 표시는 화면이 한다. */
  onDelete?: () => void;
};

/** target 이 없으면 신규 등록. 화면은 대상마다 key 를 바꿔 새로 마운트한다. */
export function BrandEditorModal({ target, onClose, onSaved, onDelete }: BrandEditorModalProps) {
  const { message, modal } = App.useApp();
  const creating = !target;
  const original = target ? toBrandDraft(target) : EMPTY_BRAND_DRAFT;
  const [draft, setDraft] = useState<BrandDraft>(original);
  const [logo, setLogo] = useState<PickedLogo>();
  const [saving, setSaving] = useState(false);
  const dirty = Boolean(logo) || JSON.stringify(draft) !== JSON.stringify(original);
  const logoSrc = logo?.preview ?? (target?.storageKey ? adminImageUrl(target.storageKey) : undefined);

  const pickLogo = (file: File) => {
    if (file.type !== ADMIN_IMAGE_CONTENT_TYPE) {
      message.error("WebP 이미지만 올릴 수 있습니다.");
      return Upload.LIST_IGNORE;
    }
    const reader = new FileReader();
    reader.onload = () => setLogo({ file, preview: String(reader.result) });
    reader.readAsDataURL(file);
    return Upload.LIST_IGNORE;
  };
  const close = () => {
    if (!dirty) { onClose(); return; }
    modal.confirm({ title: "변경 내용을 버릴까요?", okText: "버리기", cancelText: "계속 수정", onOk: onClose });
  };
  const save = async () => {
    const draftError = findDraftError(draft, creating, Boolean(logo));
    if (draftError) { message.warning(draftError); return; }
    setSaving(true);
    try {
      if (!await saveBrand(target, draft, logo?.file)) { onClose(); return; }
      message.success(creating ? "브랜드를 등록했습니다." : "브랜드를 수정했습니다.");
      onSaved();
    } catch (error) {
      message.error(error instanceof Error ? error.message : "브랜드를 저장하지 못했습니다.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      title={creating ? "신규 브랜드" : "브랜드 수정"}
      okText={creating ? "등록" : "저장"}
      cancelText="취소"
      confirmLoading={saving}
      onOk={save}
      onCancel={close}
      footer={(_, { OkBtn, CancelBtn }) => (
        <Flex justify="space-between" gap={8}>
          <span>{onDelete && <Button danger disabled={saving} onClick={onDelete}>삭제</Button>}</span>
          <Space><CancelBtn /><OkBtn /></Space>
        </Flex>
      )}
    >
      <Form layout="vertical" requiredMark={false}>
        <Form.Item label="브랜드명" required>
          <Input value={draft.name} maxLength={50} onChange={(event) => setDraft({ ...draft, name: event.target.value })} />
        </Form.Item>
        <Form.Item label="브랜드 코드" required={creating}>
          <Input value={draft.code} maxLength={30} disabled={!creating} onChange={(event) => setDraft({ ...draft, code: event.target.value })} />
        </Form.Item>
        <Form.Item label="로고" required={creating}>
          <Space size={16}>
            {logoSrc && <Image src={logoSrc} alt="로고" width={64} height={64} preview={false} styles={{ image: { objectFit: "contain" } }} />}
            <Upload accept={ADMIN_IMAGE_CONTENT_TYPE} showUploadList={false} beforeUpload={pickLogo}>
              <Button icon={<UploadOutlined />}>{logoSrc ? "로고 변경" : "로고 선택"}</Button>
            </Upload>
          </Space>
        </Form.Item>
        {FLAG_FIELDS.map(({ key, label }) => (
          <div key={key} className="support-control">
            <Text strong>{label}</Text>
            <Switch checked={draft[key]} onChange={(value) => setDraft({ ...draft, [key]: value })} checkedChildren="O" unCheckedChildren="X" aria-label={label} />
          </div>
        ))}
      </Form>
    </Modal>
  );
}
