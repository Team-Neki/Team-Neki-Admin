// Node 테스트가 직접 import 하므로 타입 외에는 import 하지 않는다.
import type { BulkKeywordRow } from "../api/dictionary-api";

export const BULK_MAX_ROWS = 1000;

/** 헤더 이름 -> 요청 필드. category, keyword 는 필수, 나머지는 없어도 된다. */
const COLUMNS = { category: "category", keyword: "keyword", synonym: "synonyms", typo: "typos", abbreviation: "abbreviations" } as const;
type Column = keyof typeof COLUMNS;

export const SAMPLE_CSV = [
  "category,keyword,synonym,typo,abbreviation",
  "브랜드,포토이즘,포토 이즘|포토이즘박스,포토이증,",
  "지하철,강남역,강남,강냠역,",
  "지점명,\"홍대입구, 2호점\",,,",
].join("\n");

export type ParsedCsv =
  | { ok: true; rows: BulkKeywordRow[]; lines: number[] }
  | { ok: false; error: string };

/** RFC 4180 레코드와 각 레코드가 시작한 줄 번호(1부터). 따옴표 안 쉼표·줄바꿈과 "" 이스케이프를 처리한다. */
function readRecords(text: string) {
  const records: { line: number; cells: string[] }[] = [];
  let cells: string[] = [];
  let cell = "";
  let quoted = false;
  let line = 1;
  let start = 1;
  const endRecord = () => { cells.push(cell); records.push({ line: start, cells }); cells = []; cell = ""; };
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quoted) {
      if (char === "\"" && text[i + 1] === "\"") { cell += "\""; i++; }
      else if (char === "\"") quoted = false;
      else { if (char === "\n") line++; cell += char; }
    } else if (char === "\"") quoted = true;
    else if (char === ",") { cells.push(cell); cell = ""; }
    else if (char === "\n" || char === "\r") {
      if (char === "\r" && text[i + 1] === "\n") i++;
      endRecord();
      line++;
      start = line;
    } else cell += char;
  }
  if (cell || cells.length) endRecord();
  return records;
}

const splitTerms = (value: string | undefined) => (value ?? "").split("|").map((term) => term.trim()).filter(Boolean);

/**
 * 사전 일괄 등록 CSV 를 요청 행으로 바꾼다. 첫 줄은 헤더이고 열 순서는 상관없다.
 * 칸 안 여러 값은 | 로 나누고 앞뒤 공백만 지운다. 완전히 빈 줄은 건너뛰고, lines[i] 는 rows[i] 의 CSV 줄 번호다.
 */
export function parseDictionaryCsv(text: string): ParsedCsv {
  const [header, ...records] = readRecords(text.replace(/^﻿/, ""));
  if (!header) return { ok: false, error: "빈 파일입니다." };
  const index = new Map<Column, number>();
  header.cells.forEach((name, i) => {
    const column = name.trim().toLowerCase();
    if (column in COLUMNS && !index.has(column as Column)) index.set(column as Column, i);
  });
  const missing = (["category", "keyword"] as const).filter((column) => !index.has(column));
  if (missing.length) return { ok: false, error: `헤더에 ${missing.join(", ")} 열이 없습니다.` };

  const rows: BulkKeywordRow[] = [];
  const lines: number[] = [];
  for (const { line, cells } of records) {
    if (cells.every((value) => !value.trim())) continue;
    const at = (column: Column) => { const i = index.get(column); return i === undefined ? undefined : cells[i]; };
    rows.push({
      category: (at("category") ?? "").trim(),
      keyword: (at("keyword") ?? "").trim(),
      synonyms: splitTerms(at("synonym")),
      typos: splitTerms(at("typo")),
      abbreviations: splitTerms(at("abbreviation")),
    });
    lines.push(line);
  }
  if (!rows.length) return { ok: false, error: "등록할 행이 없습니다." };
  if (rows.length > BULK_MAX_ROWS) return { ok: false, error: `한 번에 ${BULK_MAX_ROWS}행까지 올릴 수 있습니다. (${rows.length}행)` };
  return { ok: true, rows, lines };
}

/** 미리보기용 카테고리별 행 수. 처음 나온 순서를 따른다. */
export function countByCategory(rows: BulkKeywordRow[]) {
  const counts = new Map<string, number>();
  for (const { category } of rows) counts.set(category, (counts.get(category) ?? 0) + 1);
  return [...counts].map(([category, count]) => ({ category, count }));
}
