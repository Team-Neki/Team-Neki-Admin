"use client";

import { App, Button, Card, Empty, Flex, Image, Pagination, Segmented, Spin, Tag, Typography, Upload } from "antd";
import { useState } from "react";
import { adminImageUrl } from "../../../shared/api/admin-api-client";
import { ADMIN_IMAGE_CONTENT_TYPE } from "../../../shared/api/media-upload";
import { AdminApiStatePanel } from "../../../shared/ui/AdminApiStatePanel";
import { AdminPageHeader } from "../../../shared/ui/AdminPageHeader";
import type { PoseInfo } from "../api/pose-api";
import { HEAD_COUNTS, POSE_PAGE_SIZE, RELATIONS, allowsRelation, headCountLabel, relationLabel, type HeadCountFilter, type PoseFilter, type PoseUploadDraft, type Relation } from "../model/poses";
import { usePoseActions } from "../model/usePoseActions";
import { usePoseList } from "../model/usePoseList";
import { PoseUploadModal } from "./PoseUploadModal";

const { Text, Title } = Typography;

const ALL_POSES: PoseFilter = { headCount: "all", relation: "all", page: 1 };

// globals.css 의 people-1~4 색상. 5인 이상은 4인 색을 쓴다.
const peopleTagClass = (pose: PoseInfo) => `pose-people-tag people-${Math.min(HEAD_COUNTS.indexOf(pose.headCount) + 1, 4)}`;

export function PoseScreen() {
  const { modal } = App.useApp();
  const [filter, setFilter] = useState<PoseFilter>(ALL_POSES);
  const [uploadOpen, setUploadOpen] = useState(false);
  const { data, loading, error, reload } = usePoseList(filter);
  const actions = usePoseActions();
  const poses = data?.poses ?? [];
  const filtered = filter.headCount !== "all" || filter.relation !== "all";

  const upload = async (files: File[], draft: PoseUploadDraft) => {
    const ok = await actions.upload(files, draft);
    if (ok) {
      setUploadOpen(false);
      setFilter({ headCount: draft.headCount, relation: "all", page: 1 });
      reload();
    }
    return ok;
  };

  const confirmDelete = (pose: PoseInfo) => modal.confirm({
    title: "포즈를 삭제할까요?",
    okText: "삭제",
    okButtonProps: { danger: true },
    cancelText: "취소",
    onOk: async () => {
      if (!(await actions.remove(pose.id))) return;
      // 페이지의 마지막 포즈를 지우면 앞 페이지로 이동한다.
      if (poses.length === 1 && filter.page > 1) setFilter({ ...filter, page: filter.page - 1 });
      else reload();
    },
  });

  return (
    <>
      <AdminPageHeader title="포즈 관리" action={<Button type="primary" onClick={() => setUploadOpen(true)}>포즈 업로드</Button>} />

      <Card className="content-card pose-library-card">
        <div className="pose-library-heading">
          <Title level={3}>포즈 목록</Title>
          <Text className="pose-total-copy"><strong>{data?.totalCount ?? 0}</strong>개</Text>
        </div>

        <Flex vertical align="flex-start" gap={8} className="pose-filter-rail">
          <Segmented<HeadCountFilter>
            block
            className="pose-filter-segmented"
            classNames={{ item: "pose-filter-segment-item" }}
            name="pose-head-count-filter"
            size="large"
            value={filter.headCount}
            aria-label="포즈 인원수 필터"
            options={[{ value: "all", label: "전체" }, ...HEAD_COUNTS.map((value) => ({ value, label: headCountLabel[value] }))]}
            onChange={(headCount) => setFilter({ headCount, relation: allowsRelation(headCount) ? filter.relation : "all", page: 1 })}
          />
          <Segmented<Relation | "all">
            name="pose-relation-filter"
            value={filter.relation}
            disabled={!allowsRelation(filter.headCount)}
            aria-label="포즈 관계 필터"
            options={[{ value: "all", label: "전체 관계" }, ...RELATIONS.map((value) => ({ value, label: relationLabel[value] }))]}
            onChange={(relation) => setFilter({ ...filter, relation, page: 1 })}
          />
        </Flex>

        {error ? <AdminApiStatePanel error={error} onRetry={reload} /> : (
          <Spin spinning={loading}>
            <div style={{ minHeight: 240 }}>
              {poses.length ? (
                <div className="pose-grid" data-testid="pose-grid">
                  {poses.map((pose) => {
                    const busy = actions.pendingId === pose.id;
                    return (
                      <article key={pose.id} className="pose-card">
                        <div className="pose-image-frame">
                          {pose.storageKey ? (
                            <Image src={adminImageUrl(pose.storageKey)} alt={`${headCountLabel[pose.headCount]} 포즈`} className="pose-image" preview={{ mask: "크게 보기" }} />
                          ) : (
                            <Flex align="center" justify="center" style={{ height: "100%" }}><Text type="secondary">업로드 확인 전</Text></Flex>
                          )}
                        </div>
                        <div className="pose-card-body">
                          <div className="pose-card-meta">
                            <Flex gap={4}>
                              <Tag className={peopleTagClass(pose)}>{headCountLabel[pose.headCount]}</Tag>
                              {pose.relation && <Tag className="pose-people-tag">{relationLabel[pose.relation]}</Tag>}
                            </Flex>
                            <Text type="secondary">{pose.createdAt.slice(0, 10)}</Text>
                          </div>
                          {pose.memo && <Text className="pose-file-name" ellipsis={{ tooltip: pose.memo }}>{pose.memo}</Text>}
                          {pose.sourceKey && <Text type="secondary" className="pose-file-name" ellipsis={{ tooltip: pose.sourceKey }}>{pose.sourceKey}</Text>}
                          <Flex gap={8}>
                            <Upload
                              accept={ADMIN_IMAGE_CONTENT_TYPE}
                              showUploadList={false}
                              disabled={busy}
                              beforeUpload={(file) => {
                                void actions.replaceImage(pose.id, file).then((ok) => ok && reload());
                                return Upload.LIST_IGNORE;
                              }}
                            >
                              <Button size="small" loading={busy}>이미지 교체</Button>
                            </Upload>
                            <Button size="small" danger disabled={busy} onClick={() => confirmDelete(pose)}>삭제</Button>
                          </Flex>
                        </div>
                      </article>
                    );
                  })}
                </div>
              ) : !loading && (
                <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={filtered ? "조건에 맞는 포즈가 없습니다." : "등록된 포즈가 없습니다."}>
                  {filtered ? <Button onClick={() => setFilter(ALL_POSES)}>전체 포즈 보기</Button> : <Button type="primary" onClick={() => setUploadOpen(true)}>포즈 업로드</Button>}
                </Empty>
              )}
              {!!data?.totalCount && (
                <Pagination
                  align="center"
                  style={{ marginTop: 24 }}
                  current={filter.page}
                  pageSize={POSE_PAGE_SIZE}
                  total={data.totalCount}
                  showSizeChanger={false}
                  onChange={(page) => setFilter({ ...filter, page })}
                />
              )}
            </div>
          </Spin>
        )}
      </Card>

      <PoseUploadModal open={uploadOpen} uploading={actions.uploading} onCancel={() => setUploadOpen(false)} onSubmit={upload} />
    </>
  );
}
