import { Alert, App, Button, Form, Image, Input, Modal, Radio, Select } from "antd";
import { useEffect, useMemo, useRef, useState } from "react";
import { ADMIN_IMAGE_CONTENT_TYPE, MAX_ADMIN_UPLOADS } from "../../../shared/api/media-upload";
import { HEAD_COUNTS, MAX_POSE_MEMO_LENGTH, RELATIONS, headCountLabel, relationLabel, type HeadCount, type PoseUploadDraft, type Relation } from "../model/poses";

type PoseUploadModalProps = {
  open: boolean;
  uploading: boolean;
  onCancel: () => void;
  /** 성공하면 true. 실패하면 선택한 이미지와 입력을 그대로 둔다. */
  onSubmit: (files: File[], draft: PoseUploadDraft) => Promise<boolean>;
};

const fileKey = (file: File) => `${file.name}-${file.size}-${file.lastModified}`;

export function PoseUploadModal({ open, uploading, onCancel, onSubmit }: PoseUploadModalProps) {
  const { message } = App.useApp();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [headCount, setHeadCount] = useState<HeadCount>("TWO");
  const [relation, setRelation] = useState<Relation>();
  const [memo, setMemo] = useState("");

  const previews = useMemo(() => files.map((file) => ({ file, url: URL.createObjectURL(file) })), [files]);
  useEffect(() => () => previews.forEach(({ url }) => URL.revokeObjectURL(url)), [previews]);

  const addFiles = (incoming: File[]) => {
    // 끌어놓기는 accept 를 거치지 않으므로 형식을 다시 확인한다.
    const webp = incoming.filter((file) => file.type === ADMIN_IMAGE_CONTENT_TYPE);
    if (webp.length !== incoming.length) message.warning("WebP 이미지만 선택할 수 있습니다.");
    const existing = new Set(files.map(fileKey));
    const unique = webp.filter((file) => !existing.has(fileKey(file)));
    const room = MAX_ADMIN_UPLOADS - files.length;
    if (unique.length > room) message.warning(`한 번에 최대 ${MAX_ADMIN_UPLOADS}장까지 올릴 수 있습니다.`);
    setFiles([...files, ...unique.slice(0, room)]);
  };

  const reset = () => {
    setFiles([]);
    setHeadCount("TWO");
    setRelation(undefined);
    setMemo("");
  };

  const submit = async () => {
    if (await onSubmit(files, { headCount, relation, memo })) reset();
  };

  return (
    <Modal
      open={open}
      title="포즈 업로드"
      width={760}
      okText={`${files.length}개 포즈 등록`}
      cancelText="취소"
      confirmLoading={uploading}
      okButtonProps={{ disabled: files.length === 0 }}
      onOk={submit}
      onCancel={() => {
        if (uploading) return;
        reset();
        onCancel();
      }}
    >
      <Alert type="info" showIcon title={`WebP · 최대 ${MAX_ADMIN_UPLOADS}장`} />

      <Form layout="vertical" requiredMark={false} className="pose-upload-form">
        <Form.Item label="인원수" required>
          <Radio.Group
            value={headCount}
            onChange={(event) => setHeadCount(event.target.value)}
            optionType="button"
            buttonStyle="solid"
            options={HEAD_COUNTS.map((value) => ({ value, label: headCountLabel[value] }))}
            aria-label="포즈 인원수"
          />
        </Form.Item>

        <Form.Item label="관계">
          <Select<Relation>
            allowClear
            placeholder="선택 안 함"
            disabled={headCount !== "TWO"}
            value={headCount === "TWO" ? relation : undefined}
            onChange={setRelation}
            options={RELATIONS.map((value) => ({ value, label: relationLabel[value] }))}
            aria-label="포즈 관계"
          />
        </Form.Item>

        <Form.Item label="메모">
          <Input value={memo} onChange={(event) => setMemo(event.target.value)} maxLength={MAX_POSE_MEMO_LENGTH} showCount placeholder="선택 입력" aria-label="포즈 메모" />
        </Form.Item>

        <Form.Item label="포즈 이미지" required extra={`${files.length}/${MAX_ADMIN_UPLOADS}장 선택`}>
          <input
            ref={fileInputRef}
            type="file"
            accept={ADMIN_IMAGE_CONTENT_TYPE}
            multiple
            hidden
            onChange={(event) => {
              addFiles(Array.from(event.target.files ?? []));
              event.target.value = "";
            }}
          />
          <div
            className="pose-dropzone"
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault();
              addFiles(Array.from(event.dataTransfer.files));
            }}
          >
            <strong>이미지를 끌어놓거나 파일을 선택하세요</strong>
            <Button onClick={() => fileInputRef.current?.click()}>이미지 선택</Button>
          </div>
        </Form.Item>
      </Form>

      {previews.length > 0 && (
        <div className="pose-upload-previews" aria-label="선택한 포즈 이미지">
          {previews.map(({ file, url }) => (
            <div key={fileKey(file)} className="pose-upload-preview">
              <Image src={url} alt={`${file.name} 미리보기`} preview={false} />
              <button type="button" disabled={uploading} onClick={() => setFiles((current) => current.filter((item) => item !== file))} aria-label={`${file.name} 제거`}>
                제거
              </button>
            </div>
          ))}
        </div>
      )}
    </Modal>
  );
}
