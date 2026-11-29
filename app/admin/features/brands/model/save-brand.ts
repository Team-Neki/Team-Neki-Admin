import { uploadAdminImages } from "../../../shared/api/media-upload";
import { createBrand, updateBrand, type BrandInfo } from "../api/brand-api";
import { toCreateBody, toPatchBody, type BrandDraft } from "./brand-form";

/** 새 로고가 있으면 먼저 올리고 등록·수정한다. 수정할 내용이 없으면 요청하지 않고 false 를 돌려준다. */
export async function saveBrand(target: BrandInfo | undefined, draft: BrandDraft, logo?: File) {
  const storageKey = logo && (await uploadAdminImages([logo], "LOGO"))[0];
  if (!target) {
    if (!storageKey) throw new Error("로고 이미지를 선택해 주세요.");
    await createBrand(toCreateBody(draft, storageKey));
    return true;
  }
  const body = toPatchBody(target, draft, storageKey);
  if (body) await updateBrand(target.id, body);
  return Boolean(body);
}
