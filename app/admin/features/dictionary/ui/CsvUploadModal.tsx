import UploadOutlined from "@ant-design/icons/UploadOutlined";
import { Alert, Button, Flex, Modal, Table, Tag, Typography, Upload } from "antd";
import { useState } from "react";
import type { BulkKeywordResult, BulkKeywordRow } from "../api/dictionary-api";
import { SAMPLE_CSV, countByCategory, parseDictionaryCsv, type ParsedCsv } from "../model/dictionary-csv";

const { Text } = Typography;

// Excel 이 한글을 UTF-8 로 읽도록 BOM 을 붙인다.
const SAMPLE_HREF = `data:text/csv;charset=utf-8,${encodeURIComponent(`﻿${SAMPLE_CSV}\n`)}`;

type CsvUploadModalProps = {
  onUpload: (rows: BulkKeywordRow[]) => Promise<{ data: BulkKeywordResult } | undefined>;
  onClose: () => void;
};

/** CSV 를 읽어 미리보기를 보여 주고 등록한다. 오류가 있으면 아무것도 저장되지 않으며 CSV 줄 번호별로 보여 준다. */
export function CsvUploadModal({ onUpload, onClose }: CsvUploadModalProps) {
  const [file, setFile] = useState<{ name: string; parsed: ParsedCsv }>();
  const [errors, setErrors] = useState<{ line: number; message: string }[]>([]);
  const [saving, setSaving] = useState(false);
  const parsed = file?.parsed;

  const read = async (selected: File) => {
    setFile({ name: selected.name, parsed: parseDictionaryCsv(await selected.text()) });
    setErrors([]);
  };

  const submit = async () => {
    if (!parsed?.ok || saving) return;
    setSaving(true);
    const result = await onUpload(parsed.rows);
    setSaving(false);
    if (!result) return;
    if (!result.data.errors.length) { onClose(); return; }
    // 서버 row 는 rows 의 1부터 센 순번이다.
    setErrors(result.data.errors.map(({ row, message }) => ({ line: parsed.lines[row - 1] ?? row + 1, message })));
  };

  return (
    <Modal
      open
      title="CSV 업로드"
      okText="등록"
      cancelText="닫기"
      okButtonProps={{ disabled: !parsed?.ok || errors.length > 0 }}
      confirmLoading={saving}
      onOk={submit}
      onCancel={onClose}
      width={640}
    >
      <Flex vertical gap={12}>
        <Flex gap={12} align="center" wrap>
          <Upload accept=".csv,text/csv" maxCount={1} showUploadList={false} beforeUpload={(selected) => { void read(selected); return false; }}>
            <Button icon={<UploadOutlined />}>파일 선택</Button>
          </Upload>
          {file && <Text>{file.name}</Text>}
          <a href={SAMPLE_HREF} download="dictionary-sample.csv" style={{ marginLeft: "auto" }}>샘플 CSV</a>
        </Flex>
        <Text type="secondary">열: category, keyword, synonym, typo, abbreviation · 여러 값은 | 로 구분</Text>
        {parsed && !parsed.ok && <Alert type="error" showIcon title={parsed.error} />}
        {parsed?.ok && (
          <Flex vertical gap={8}>
            <Text>{parsed.rows.length}행</Text>
            <Flex gap={4} wrap>{countByCategory(parsed.rows).map(({ category, count }) => <Tag key={category}>{category || "(빈 카테고리)"} {count}</Tag>)}</Flex>
          </Flex>
        )}
        {errors.length > 0 && (
          <>
            <Alert type="error" showIcon title={`오류 ${errors.length}건. 아무것도 저장되지 않았습니다. 파일을 고친 뒤 다시 선택해 주세요.`} />
            <Table
              rowKey={(error) => `${error.line}:${error.message}`}
              size="small"
              columns={[{ title: "줄", dataIndex: "line", width: 72 }, { title: "사유", dataIndex: "message" }]}
              dataSource={errors}
              pagination={errors.length > 10 ? { pageSize: 10, showSizeChanger: false } : false}
            />
          </>
        )}
      </Flex>
    </Modal>
  );
}
