import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { tabAfterSave, toBoothListQuery } from "../app/admin/features/booths/model/booth-list.ts";

test("all-booth query sends filters with a 0-based page", () => {
  assert.deepEqual(
    toBoothListQuery({ brandId: 3, keyword: " 강남 ", sourceType: "MANUAL" }, { page: 2, size: 50 }),
    { brandId: 3, keyword: "강남", sourceType: "MANUAL", page: 1, size: 50 },
  );
});

test("a blank keyword is omitted and unset filters stay undefined", () => {
  const query = toBoothListQuery({ keyword: "   " }, { page: 1, size: 20 });
  assert.equal("keyword" in query, false);
  assert.deepEqual(query, { brandId: undefined, sourceType: undefined, page: 0, size: 20 });
});

test("closing the booth editor keeps the tab it was opened from unless a new booth was saved", async () => {
  assert.equal(tabAfterSave("all", false), "all");
  assert.equal(tabAfterSave("manual", false), "manual");
  assert.equal(tabAfterSave("all", true), "manual");
  // 편집기를 여는 쪽(신규 등록, 전체 부스의 수정)이 탭을 바꾸면 취소했을 때 다른 탭으로 돌아온다.
  const screen = await readFile(new URL("../app/admin/features/booths/ui/BoothScreen.tsx", import.meta.url), "utf8");
  assert.equal(screen.match(/setTab\(/g)?.length, 2);
  assert.ok(screen.includes("setTab((current) => tabAfterSave(current, !initial))"));
  assert.ok(screen.includes("onChange={(key) => setTab(key as BoothTab)}"));
});
