import assert from "node:assert/strict";
import test from "node:test";
import { EMPTY_DRAFT, brandName, isInKorea, toCreateBody, toDraft, toPatchBody, validateDraft } from "../app/admin/features/manual-booths/model/manual-booth.ts";

const booth = { id: 7, brandId: 3, branchName: "강남점", address: "서울 강남구 테헤란로 1", phone: "02-555-0147", longitude: 127.0276, latitude: 37.4979, createdAt: "2026-11-01T10:00:00", updatedAt: "2026-11-02T10:00:00" };
const original = toDraft(booth);

test("Korean coordinate range matches the server bounds inclusively", () => {
  assert.equal(isInKorea(127.0276, 37.4979), true);
  assert.equal(isInKorea(124.5, 33), true);
  assert.equal(isInKorea(132, 38.6), true);
  assert.equal(isInKorea(124.49, 37), false);
  assert.equal(isInKorea(132.01, 37), false);
  assert.equal(isInKorea(127, 32.99), false);
  assert.equal(isInKorea(127, 38.61), false);
  // 경도·위도를 뒤바꿔 입력한 경우
  assert.equal(isInKorea(37.4979, 127.0276), false);
});

test("validation requires brand, names, coordinates and the Korean range", () => {
  const complete = { ...EMPTY_DRAFT, brandId: 3, branchName: "강남점", address: "서울", longitude: 127, latitude: 37 };
  assert.equal(validateDraft(complete), null);
  assert.ok(validateDraft({ ...complete, brandId: undefined }));
  assert.ok(validateDraft({ ...complete, branchName: "   " }));
  assert.ok(validateDraft({ ...complete, address: "" }));
  assert.ok(validateDraft({ ...complete, longitude: null }));
  assert.ok(validateDraft({ ...complete, latitude: 39 }));
});

test("create body trims text and sends an empty phone as none", () => {
  assert.deepEqual(toCreateBody({ brandId: 3, branchName: " 강남점 ", address: " 서울 ", phone: "  ", longitude: 127, latitude: 37 }), { brandId: 3, branchName: "강남점", address: "서울", phone: "", longitude: 127, latitude: 37 });
});

test("patch body is null when nothing changed, including whitespace-only edits", () => {
  assert.equal(toPatchBody(original, original), null);
  assert.equal(toPatchBody(original, { ...original, branchName: " 강남점 " }), null);
  assert.equal(toPatchBody(toDraft({ ...booth, phone: null }), { ...original, phone: "" }), null);
});

test("patch body sends only changed fields and pairs longitude with latitude", () => {
  assert.deepEqual(toPatchBody(original, { ...original, branchName: "역삼점" }), { branchName: "역삼점" });
  assert.deepEqual(toPatchBody(original, { ...original, longitude: 127.1 }), { longitude: 127.1, latitude: 37.4979 });
  assert.deepEqual(toPatchBody(original, { ...original, latitude: 37.5 }), { longitude: 127.0276, latitude: 37.5 });
  assert.deepEqual(toPatchBody(original, { ...original, address: "서울 서초구", phone: "010-0000-0000" }), { address: "서울 서초구", phone: "010-0000-0000" });
});

test("clearing the phone sends an empty string", () => {
  assert.deepEqual(toPatchBody(original, { ...original, phone: " " }), { phone: "" });
});

test("brand name falls back to the id for unknown or deleted brands", () => {
  const brands = [{ id: 3, name: "포토이즘" }];
  assert.equal(brandName(brands, 3), "포토이즘");
  assert.equal(brandName(brands, 9), "브랜드 #9");
});
