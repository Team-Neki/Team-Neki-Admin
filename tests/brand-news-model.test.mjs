import assert from "node:assert/strict";
import test from "node:test";

import { displayTitle, findDraftError, formatPeriod, parseStatusFilter, toAdminValues, toDraft, toListParams } from "../app/admin/features/brand-news/model/collaboration.ts";

const collected = { title: "수집 제목", excerpt: "수집 본문", startDate: "2026-12-01", endDate: "2026-12-31" };
const noAdmin = { hidden: false, title: null, excerpt: null, period: null };

test("list params send 0-based pages and drop the 'all' filters", () => {
  assert.deepEqual(toListParams({ brand: "all", hidden: "all", status: "all", keyword: "  ", page: 1, size: 20 }), { brandId: undefined, hidden: undefined, status: undefined, keyword: undefined, page: 0, size: 20 });
  assert.deepEqual(toListParams({ brand: "7", hidden: "hidden", status: "ONGOING", keyword: " 콜라보 ", page: 3, size: 50 }), { brandId: 7, hidden: true, status: "ONGOING", keyword: "콜라보", page: 2, size: 50 });
  assert.equal(toListParams({ brand: "abc", hidden: "visible", status: "all", keyword: "", page: 1, size: 20 }).brandId, undefined);
  assert.equal(toListParams({ brand: "1", hidden: "visible", status: "all", keyword: "", page: 1, size: 20 }).hidden, false);
});

test("URL status values outside the server enum fall back to all", () => {
  for (const value of ["ONGOING", "UPCOMING", "END"]) assert.equal(parseStatusFilter(value), value);
  for (const value of [null, "", "ongoing", "all", "toString", "__proto__"]) assert.equal(parseStatusFilter(value), "all");
});

test("PUT body always carries every admin field so a hidden toggle keeps edited values", () => {
  const admin = { hidden: false, title: "고친 제목", excerpt: null, period: { startDate: "2026-12-20", endDate: null } };
  const body = toAdminValues({ ...toDraft({ admin, collected }), hidden: true });
  assert.deepEqual(body, { hidden: true, title: "고친 제목", excerpt: null, period: { startDate: "2026-12-20", endDate: null } });
  assert.deepEqual(Object.keys(body), ["hidden", "title", "excerpt", "period"]);
});

test("empty text and collected period mode revert to collected values", () => {
  const draft = toDraft({ admin: noAdmin, collected });
  assert.equal(draft.periodMode, "collected");
  // 직접 지정으로 바꾸면 수집 기간에서 시작한다.
  assert.deepEqual([draft.startDate, draft.endDate], ["2026-12-01", "2026-12-31"]);
  assert.deepEqual(toAdminValues({ ...draft, title: "   ", excerpt: "" }), noAdmin);
  assert.deepEqual(toAdminValues({ ...draft, periodMode: "custom", endDate: null }).period, { startDate: "2026-12-01", endDate: null });
});

test("draft validation follows the server limits", () => {
  const draft = toDraft({ admin: noAdmin, collected });
  assert.equal(findDraftError(draft), undefined);
  assert.match(findDraftError({ ...draft, title: "가".repeat(256) }), /255자/);
  assert.match(findDraftError({ ...draft, excerpt: "가".repeat(10_001) }), /10,000자/);
  assert.match(findDraftError({ ...draft, periodMode: "custom", startDate: "2026-12-31", endDate: "2026-12-01" }), /시작일/);
  assert.equal(findDraftError({ ...draft, periodMode: "collected", startDate: "2026-12-31", endDate: "2026-12-01" }), undefined);
});

test("an empty end date reads as open-ended only when an admin set it", () => {
  assert.equal(formatPeriod("2026-12-20", null, "admin"), "2026-12-20 ~ 종료일 없음(상시)");
  assert.equal(formatPeriod("2026-12-20", null, "collected"), "2026-12-20 ~ 종료일 미확인");
  assert.equal(formatPeriod(null, null, "collected"), "미확인");
  assert.equal(formatPeriod("2026-12-20", null), "2026-12-20 ~");
  assert.equal(displayTitle(null, "하루필름"), "하루필름");
});
