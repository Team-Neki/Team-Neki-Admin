import { useEffect, useRef } from "react";
import ArrowLeftOutlined from "@ant-design/icons/ArrowLeftOutlined";
import ExportOutlined from "@ant-design/icons/ExportOutlined";
import { Button, Card, Tag, Typography } from "antd";
import { adminImageUrl } from "../../../shared/api/admin-api-client";
import type { CollaborationDetail } from "../api/collaboration-api";
import { displayTitle, formatPeriod, sourceLabel, statusColor, statusLabel } from "../model/collaboration";
import { CollaborationEditor } from "./CollaborationEditor";
import { NewsGallery } from "./NewsGallery";
import styles from "./BrandNewsScreen.module.css";

const { Title, Text } = Typography;
const formatTime = (value: string) => value.replace("T", " ").slice(0, 16);

export function BrandNewsDetail({ detail, onBack, onSaved }: { detail: CollaborationDetail; onBack: () => void; onSaved: (next: CollaborationDetail) => void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, []);
  const { admin, collected } = detail;
  const title = displayTitle(admin.title || collected.title, detail.brandName);
  const excerpt = admin.excerpt || collected.excerpt;
  const period = admin.period ? formatPeriod(admin.period.startDate, admin.period.endDate, "admin") : formatPeriod(collected.startDate, collected.endDate, "collected");
  return <>
    <div className={styles.detailNavigation}>
      <Button icon={<ArrowLeftOutlined />} onClick={onBack}>목록으로</Button>
      <Typography.Link className={styles.originalLink} href={detail.sourceUrl} target="_blank" rel="noopener noreferrer"><ExportOutlined />원문 보기</Typography.Link>
    </div>
    <Card className={`content-card ${styles.detailCard}`}>
      <div className={styles.detailLayout}>
        <NewsGallery images={detail.imageStorageKeys.map(adminImageUrl)} title={title} />
        <section className={styles.detailContent}>
          <div className={styles.detailMeta}><Text strong>{detail.brandName ?? "브랜드 미확인"}</Text><Tag color={statusColor[detail.status]}>{statusLabel[detail.status]}</Tag>{admin.hidden && <Tag>숨김</Tag>}</div>
          <h1 ref={heading} tabIndex={-1} className={styles.detailTitle}>{title}</h1>
          <dl className={styles.facts}>
            <div><dt>수집처</dt><dd>{sourceLabel[detail.sourceType]}</dd></div>
            <div><dt>게시일</dt><dd>{detail.publishedOn ?? "미확인"}</dd></div>
            <div><dt>기간</dt><dd>{period}{admin.period && <Tag className={styles.factTag}>직접 지정</Tag>}</dd></div>
            <div><dt>최초 수집</dt><dd>{formatTime(detail.firstObservedAt)}</dd></div>
          </dl>
          {excerpt && <div className={styles.caption}><Title level={2}>게시 내용</Title><p>{excerpt}</p></div>}
        </section>
      </div>
    </Card>
    <Card className={`content-card ${styles.detailCard} ${styles.editorCard}`} title="노출 설정">
      <CollaborationEditor key={JSON.stringify(admin)} detail={detail} onSaved={onSaved} />
    </Card>
  </>;
}
