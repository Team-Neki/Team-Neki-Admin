import assert from "node:assert/strict";
import test from "node:test";

import { formatDateTime, publishActionLabel, toKeywordBody, toKeywordDraft, toSettingsPatch } from "../app/admin/features/dictionary/model/dictionary.ts";

test("keyword body trims only the edges and drops empty terms", () => {
  assert.deepEqual(
    toKeywordBody({ keyword: "  인생네컷 ", synonyms: [" Life 4 Cut ", "   ", "인생 네컷"], typos: ["인샹네컷\t"], abbreviations: [] }),
    { keyword: "인생네컷", synonyms: ["Life 4 Cut", "인생 네컷"], typos: ["인샹네컷"], abbreviations: [] },
  );
});

test("keyword body keeps case, inner spaces and repeated terms for the server to judge", () => {
  const body = toKeywordBody({ keyword: "PhotoIsm", synonyms: ["photo  ism", "PHOTOISM"], typos: ["포토 이즘", " 포토 이즘"], abbreviations: ["PI"] });
  assert.deepEqual(body, { keyword: "PhotoIsm", synonyms: ["photo  ism", "PHOTOISM"], typos: ["포토 이즘", "포토 이즘"], abbreviations: ["PI"] });
});

test("editing starts from the item's keyword and lists only", () => {
  const item = { id: 3, keyword: "강남", synonyms: ["강남역"], typos: [], abbreviations: ["GN"], updatedAt: "2026-12-01T10:00:00" };
  assert.deepEqual(toKeywordDraft(item), { keyword: "강남", synonyms: ["강남역"], typos: [], abbreviations: ["GN"] });
});

test("publish action depends on the version against the active one", () => {
  assert.equal(publishActionLabel(1, undefined), "발행");
  assert.equal(publishActionLabel(5, 3), "발행");
  assert.equal(publishActionLabel(2, 3), "롤백");
  assert.equal(publishActionLabel(3, 3), "다시 발행");
});

test("settings patch carries only changed fields and trims the prefix edges", () => {
  const original = { s3Prefix: "search/dictionary", scheduleEnabled: false, scheduleIntervalMinutes: 60 };
  assert.equal(toSettingsPatch(original, { ...original, s3Prefix: " search/dictionary " }), null);
  assert.deepEqual(toSettingsPatch(original, { ...original, scheduleEnabled: true, scheduleIntervalMinutes: 1440 }), { scheduleEnabled: true, scheduleIntervalMinutes: 1440 });
  assert.deepEqual(toSettingsPatch(original, { ...original, s3Prefix: " search/Dict v2 " }), { s3Prefix: "search/Dict v2" });
});

test("server date-times show to the minute", () => {
  assert.equal(formatDateTime("2026-12-02T09:05:33.123"), "2026-12-02 09:05");
  assert.equal(formatDateTime("2026-12-02 09:05:33"), "2026-12-02 09:05");
});
