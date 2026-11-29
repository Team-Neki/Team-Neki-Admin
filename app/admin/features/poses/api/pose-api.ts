import { adminApi } from "../../../shared/api/admin-api-client";
import { uploadAdminImages } from "../../../shared/api/media-upload";
import { toUploadBody, type HeadCount, type PoseUploadDraft, type Relation, type toPoseListQuery } from "../model/poses";

export type PoseInfo = {
  id: number;
  headCount: HeadCount;
  memo: string | null;
  relation: Relation | null;
  sourceKey: string | null;
  /** 서버 LocalDateTime `YYYY-MM-DDTHH:mm:ss` */
  createdAt: string;
  /** 업로드가 확인되지 않은 미디어는 null 이다. */
  storageKey: string | null;
};

export type PoseListResponse = { headCount: HeadCount | null; totalCount: number; totalPages: number; poses: PoseInfo[] };

export const fetchPoses = (query: ReturnType<typeof toPoseListQuery>, signal: AbortSignal) =>
  adminApi<PoseListResponse>("/admin/pose", { query, signal });

/** 이미지를 올린 뒤 받은 storageKey 로 포즈를 일괄 등록한다. */
export async function createPoses(files: File[], draft: PoseUploadDraft) {
  const storageKeys = await uploadAdminImages(files, "POSE");
  await adminApi<null>("/admin/pose", { method: "POST", body: toUploadBody(storageKeys, draft) });
}

export async function replacePoseImage(id: number, file: File) {
  const [storageKey] = await uploadAdminImages([file], "POSE");
  await adminApi<null>(`/admin/pose/${id}`, { method: "PATCH", body: { storageKey } });
}

export const deletePose = (id: number) => adminApi<null>(`/admin/pose/${id}`, { method: "DELETE" });
