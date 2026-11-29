import assert from "node:assert/strict";
import test from "node:test";

import { BRAND_PAGE_SIZE, EMPTY_BRAND_DRAFT, findDraftError, toBrandDraft, toBrandListParams, toCreateBody, toPatchBody } from "../app/admin/features/brands/model/brand-form.ts";

const brand = { id: 7, name: "인생네컷", code: "LIFE4CUT", supportAndroidQr: true, supportIosQr: false, exposeToMap: true, updatedAt: "2026-11-30", storageKey: "logo/life4cut.webp" };
const list = { keyword: "", qrFilters: [], mapFilters: [], page: 1 };

test("list params map one checked option to a boolean and send 0-based pages", () => {
  assert.deepEqual(toBrandListParams(list), { supportsQr: undefined, exposeToMap: undefined, page: 0, size: BRAND_PAGE_SIZE });
  assert.deepEqual(toBrandListParams({ ...list, qrFilters: ["supported"], mapFilters: ["hidden"], page: 3 }), { supportsQr: true, exposeToMap: false, page: 2, size: BRAND_PAGE_SIZE });
  assert.deepEqual(toBrandListParams({ ...list, qrFilters: ["unsupported"], mapFilters: ["visible"] }), { supportsQr: false, exposeToMap: true, page: 0, size: BRAND_PAGE_SIZE });
  // 지원·미지원을 모두 고르면 필터가 없는 것과 같다.
  assert.equal(toBrandListParams({ ...list, qrFilters: ["supported", "unsupported"] }).supportsQr, undefined);
});

test("a keyword switches to search params and drops filters the search API does not take", () => {
  assert.deepEqual(toBrandListParams({ ...list, keyword: "  네컷 ", qrFilters: ["supported"], mapFilters: ["visible"], page: 2 }), { keyword: "네컷", page: 1, size: BRAND_PAGE_SIZE });
  assert.equal("keyword" in toBrandListParams({ ...list, keyword: "   " }), false);
});

test("create body trims text and carries the uploaded logo key", () => {
  assert.deepEqual(
    toCreateBody({ name: " 하루필름 ", code: " HARU ", supportAndroidQr: true, supportIosQr: true, exposeToMap: false }, "logo/haru.webp"),
    { name: "하루필름", code: "HARU", storageKey: "logo/haru.webp", supportAndroidQr: true, supportIosQr: true, exposeToMap: false },
  );
});

test("patch body contains only changed fields and never the code", () => {
  const draft = toBrandDraft(brand);
  assert.equal(toPatchBody(brand, draft), null);
  assert.equal(toPatchBody(brand, { ...draft, name: " 인생네컷 " }), null);
  assert.equal(toPatchBody(brand, { ...draft, code: "OTHER" }), null);
  assert.deepEqual(toPatchBody(brand, { ...draft, name: "인생네컷 2", supportIosQr: true }), { name: "인생네컷 2", supportIosQr: true });
  assert.deepEqual(toPatchBody(brand, { ...draft, supportAndroidQr: false, exposeToMap: false }), { supportAndroidQr: false, exposeToMap: false });
  assert.deepEqual(toPatchBody(brand, draft, "logo/new.webp"), { storageKey: "logo/new.webp" });
});

test("draft errors require name, and code and logo only on create", () => {
  assert.equal(findDraftError({ ...EMPTY_BRAND_DRAFT, code: "A" }, true, true), "브랜드명을 입력해 주세요.");
  assert.equal(findDraftError({ ...EMPTY_BRAND_DRAFT, name: "A", code: "  " }, true, true), "브랜드 코드를 입력해 주세요.");
  assert.equal(findDraftError({ ...EMPTY_BRAND_DRAFT, name: "A", code: "B" }, true, false), "로고 이미지를 선택해 주세요.");
  assert.equal(findDraftError({ ...EMPTY_BRAND_DRAFT, name: "A", code: "B" }, true, true), undefined);
  assert.equal(findDraftError({ ...toBrandDraft(brand), name: " " }, false, false), "브랜드명을 입력해 주세요.");
  assert.equal(findDraftError(toBrandDraft(brand), false, false), undefined);
});
