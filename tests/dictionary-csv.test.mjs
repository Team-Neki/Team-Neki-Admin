import assert from "node:assert/strict";
import test from "node:test";

import { BULK_MAX_ROWS, SAMPLE_CSV, countByCategory, parseDictionaryCsv } from "../app/admin/features/dictionary/model/dictionary-csv.ts";

test("finds columns by header name in any order, strips BOM and splits terms on |", () => {
  const parsed = parseDictionaryCsv("﻿ Keyword ,TYPO,category,synonym\r\n포토이즘,포토이증,브랜드, 포토 이즘 || 포토이즘박스 \r\n");
  assert.deepEqual(parsed, {
    ok: true,
    rows: [{ category: "브랜드", keyword: "포토이즘", synonyms: ["포토 이즘", "포토이즘박스"], typos: ["포토이증"], abbreviations: [] }],
    lines: [2],
  });
});

test("handles quoted commas, escaped quotes and newlines, and maps rows to CSV lines past blank lines", () => {
  const parsed = parseDictionaryCsv("category,keyword,abbreviation\n\n지점명,\"홍대입구, 2호점\",\"A\"\"B\"\n , , \n지하철,\"강남\n역\",\n브랜드,하루필름,HF");
  assert.equal(parsed.ok, true);
  assert.deepEqual(parsed.rows.map((row) => [row.keyword, row.abbreviations]), [["홍대입구, 2호점", ["A\"B"]], ["강남\n역", []], ["하루필름", ["HF"]]]);
  assert.deepEqual(parsed.lines, [3, 5, 7]);
});

test("rejects missing required headers, empty files and too many rows", () => {
  assert.deepEqual(parseDictionaryCsv("keyword,synonym\n강남,"), { ok: false, error: "헤더에 category 열이 없습니다." });
  assert.equal(parseDictionaryCsv("").ok, false);
  assert.deepEqual(parseDictionaryCsv("category,keyword\n\n"), { ok: false, error: "등록할 행이 없습니다." });
  const many = ["category,keyword", ...Array.from({ length: BULK_MAX_ROWS + 1 }, (_, i) => `브랜드,k${i}`)].join("\n");
  assert.equal(parseDictionaryCsv(many).ok, false);
});

test("sample CSV parses and counts rows per category in order of appearance", () => {
  const parsed = parseDictionaryCsv(SAMPLE_CSV);
  assert.equal(parsed.ok, true);
  assert.deepEqual(countByCategory(parsed.rows), [{ category: "브랜드", count: 1 }, { category: "지하철", count: 1 }, { category: "지점명", count: 1 }]);
});
