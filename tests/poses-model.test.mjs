import assert from "node:assert/strict";
import test from "node:test";
import { HEAD_COUNTS, POSE_PAGE_SIZE, RELATIONS, allowsRelation, headCountLabel, relationLabel, toPoseListQuery, toUploadBody } from "../app/admin/features/poses/model/poses.ts";

// 실제로 전송되는 JSON 기준으로 비교한다. undefined 필드는 요청에서 빠진다.
const sent = (value) => JSON.parse(JSON.stringify(value));

test("upload body maps every storageKey in order with the shared head count and trimmed memo", () => {
  assert.deepEqual(sent(toUploadBody(["pose/a.webp", "pose/b.webp"], { headCount: "THREE", memo: "  벽 앞  " })), {
    uploads: [
      { storageKey: "pose/a.webp", headCount: "THREE", memo: "벽 앞" },
      { storageKey: "pose/b.webp", headCount: "THREE", memo: "벽 앞" },
    ],
  });
});

test("relation is sent only for two-person poses, blank memo and sourceKey are omitted", () => {
  assert.deepEqual(sent(toUploadBody(["k"], { headCount: "TWO", relation: "COUPLE", memo: "" })).uploads, [{ storageKey: "k", headCount: "TWO", relation: "COUPLE" }]);
  assert.deepEqual(sent(toUploadBody(["k"], { headCount: "TWO", memo: "" })).uploads, [{ storageKey: "k", headCount: "TWO" }]);
  for (const headCount of HEAD_COUNTS.filter((value) => value !== "TWO")) {
    assert.deepEqual(sent(toUploadBody(["k"], { headCount, relation: "FRIEND", memo: "   " })).uploads, [{ storageKey: "k", headCount }]);
  }
});

test("list query converts the 1-based page and drops 전체 filters", () => {
  assert.deepEqual(sent(toPoseListQuery({ headCount: "all", relation: "all", page: 1 })), { page: 0, size: POSE_PAGE_SIZE });
  assert.deepEqual(toPoseListQuery({ headCount: "TWO", relation: "SSUM", page: 3 }), { headCount: "TWO", relation: "SSUM", page: 2, size: POSE_PAGE_SIZE });
  assert.ok(POSE_PAGE_SIZE >= 1 && POSE_PAGE_SIZE <= 100);
});

test("relation filter is available only for 전체 and 2인", () => {
  assert.deepEqual(["all", ...HEAD_COUNTS].filter(allowsRelation), ["all", "TWO"]);
});

test("labels cover every server enum value", () => {
  assert.deepEqual(HEAD_COUNTS.map((value) => headCountLabel[value]), ["1인", "2인", "3인", "4인", "5인 이상"]);
  assert.deepEqual(RELATIONS.map((value) => relationLabel[value]), ["친구", "커플", "썸"]);
});
