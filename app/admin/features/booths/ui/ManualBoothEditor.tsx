import { Button, Flex, Form, Input, InputNumber, Modal, Select, Space } from "antd";
import { useState } from "react";
import type { BrandOption, ManualBooth } from "../api/manual-booth-api";
import { EMPTY_DRAFT, brandName, toDraft, toPatchBody, type ManualBoothDraft } from "../model/manual-booth";

type ManualBoothEditorProps = {
  brands: BrandOption[];
  brandsLoading: boolean;
  initial?: ManualBooth;
  saving: boolean;
  onSubmit: (draft: ManualBoothDraft) => void;
  onCancel: (dirty: boolean) => void;
  /** 수정일 때만 팝업 왼쪽 아래에 삭제 버튼을 둔다. */
  onDelete?: () => void;
};

export function ManualBoothEditor({ brands, brandsLoading, initial, saving, onSubmit, onCancel, onDelete }: ManualBoothEditorProps) {
  const [original] = useState(() => initial ? toDraft(initial) : EMPTY_DRAFT);
  const [draft, setDraft] = useState(original);
  const dirty = draft.brandId !== original.brandId || toPatchBody(original, draft) !== null;
  const update = (patch: Partial<ManualBoothDraft>) => setDraft((current) => ({ ...current, ...patch }));

  return (
    <Modal
      open
      width={640}
      title={initial ? "부스 정보 수정" : "신규 부스 등록"}
      onCancel={() => onCancel(dirty)}
      footer={
        <Flex justify="space-between" gap={8}>
          <span>{initial && onDelete && <Button danger disabled={saving} onClick={onDelete}>삭제</Button>}</span>
          <Space>
            <Button disabled={saving} onClick={() => onCancel(dirty)}>취소</Button>
            <Button type="primary" loading={saving} onClick={() => onSubmit(draft)}>{initial ? "변경 내용 저장" : "부스 등록"}</Button>
          </Space>
        </Flex>
      }
    >
      <Form layout="vertical" requiredMark={false}>
        <div className="two-column-form">
          <Form.Item label="브랜드" required>
            {initial
              ? <Input value={brandName(brands, initial.brandId)} disabled />
              : <Select value={draft.brandId} placeholder="브랜드 선택" loading={brandsLoading} showSearch={{ optionFilterProp: "label" }} onChange={(brandId) => update({ brandId })} options={brands.map((brand) => ({ label: brand.name, value: brand.id }))} />}
          </Form.Item>
          <Form.Item label="지점명" required>
            <Input value={draft.branchName} maxLength={255} placeholder="예: 포토이즘 강남점" onChange={(event) => update({ branchName: event.target.value })} />
          </Form.Item>
        </div>
        <Form.Item label="주소" required>
          <Input value={draft.address} maxLength={255} placeholder="도로명 주소" onChange={(event) => update({ address: event.target.value })} />
        </Form.Item>
        <div className="two-column-form">
          <Form.Item label="경도" required>
            <InputNumber value={draft.longitude} placeholder="124.5 ~ 132.0" style={{ width: "100%" }} onChange={(longitude) => update({ longitude })} />
          </Form.Item>
          <Form.Item label="위도" required>
            <InputNumber value={draft.latitude} placeholder="33.0 ~ 38.6" style={{ width: "100%" }} onChange={(latitude) => update({ latitude })} />
          </Form.Item>
        </div>
        <Form.Item label="연락처">
          <Input value={draft.phone} maxLength={32} placeholder="예: 02-555-0147" onChange={(event) => update({ phone: event.target.value })} />
        </Form.Item>
      </Form>
    </Modal>
  );
}
