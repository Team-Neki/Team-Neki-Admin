import { App } from "antd";
import { useState } from "react";
import { createPoses, deletePose, replacePoseImage } from "../api/pose-api";
import type { PoseUploadDraft } from "./poses";

/** 포즈 등록·이미지 교체·삭제 요청과 결과 알림. 성공 여부를 돌려주고 목록 갱신은 화면이 정한다. */
export function usePoseActions() {
  const { message } = App.useApp();
  const [uploading, setUploading] = useState(false);
  const [pendingId, setPendingId] = useState<number>();

  const run = async (request: () => Promise<unknown>, done: string) => {
    try {
      await request();
      message.success(done);
      return true;
    } catch (error) {
      message.error(error instanceof Error ? error.message : "요청을 처리하지 못했습니다.");
      return false;
    }
  };

  const runOnPose = async (id: number, request: () => Promise<unknown>, done: string) => {
    setPendingId(id);
    try {
      return await run(request, done);
    } finally {
      setPendingId(undefined);
    }
  };

  return {
    uploading,
    pendingId,
    upload: async (files: File[], draft: PoseUploadDraft) => {
      setUploading(true);
      try {
        return await run(() => createPoses(files, draft), `${files.length}개의 포즈를 등록했습니다.`);
      } finally {
        setUploading(false);
      }
    },
    replaceImage: (id: number, file: File) => runOnPose(id, () => replacePoseImage(id, file), "이미지를 교체했습니다."),
    remove: (id: number) => runOnPose(id, () => deletePose(id), "포즈를 삭제했습니다."),
  };
}
