import { adminApi, AdminApiError } from "./admin-api-client.ts";

type UploadTicket = {
  method: string;
  expiresAt: string;
  items: Array<{ storageKey: string; uploadTicket: string; contentType: string }>;
};

/** 서버가 받는 이미지 형식. apps/admin 은 관리자 업로드를 image/webp 로 제한한다. */
export const ADMIN_IMAGE_CONTENT_TYPE = "image/webp";
/** 업로드 티켓 한 번에 발급할 수 있는 최대 건수. */
export const MAX_ADMIN_UPLOADS = 10;

/**
 * 업로드 티켓을 받아 presigned URL 로 파일을 올리고 storageKey 를 요청 순서대로 돌려준다.
 * 돌려받은 storageKey 를 브랜드·포즈 등록 요청에 넘겨야 서버가 업로드를 확정한다.
 */
export async function uploadAdminImages(files: File[], mediaType: string, signal?: AbortSignal): Promise<string[]> {
  if (!files.length) return [];
  if (files.length > MAX_ADMIN_UPLOADS) throw new AdminApiError(400, `이미지는 한 번에 ${MAX_ADMIN_UPLOADS}개까지 올릴 수 있습니다.`);
  if (files.some((file) => file.type !== ADMIN_IMAGE_CONTENT_TYPE)) throw new AdminApiError(400, "WebP 이미지만 올릴 수 있습니다.");

  const ticket = await adminApi<UploadTicket>("/admin/media/upload", {
    method: "POST",
    body: { items: files.map((file) => ({ mediaType, contentType: file.type, size: file.size })) },
    signal,
  });
  if (ticket.items.length !== files.length) throw new AdminApiError(502, "업로드 준비 응답이 올바르지 않습니다.");

  await Promise.all(ticket.items.map(async (item, index) => {
    let response: Response;
    try {
      response = await fetch(item.uploadTicket, { method: ticket.method, headers: { "Content-Type": item.contentType }, body: files[index], signal });
    } catch (error) {
      if (signal?.aborted) throw error;
      throw new AdminApiError(0, "이미지 저장소에 연결하지 못했습니다.");
    }
    if (!response.ok) throw new AdminApiError(response.status, `${files[index].name} 업로드에 실패했습니다.`);
  }));
  return ticket.items.map((item) => item.storageKey);
}
