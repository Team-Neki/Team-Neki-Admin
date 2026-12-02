import assert from "node:assert/strict";
import test from "node:test";
import { toBoothListQuery } from "../app/admin/features/booths/model/booth-list.ts";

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
