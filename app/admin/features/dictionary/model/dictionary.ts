// Node 테스트가 직접 import 하므로 타입 외에는 import 하지 않는다.
import type { HistoryItem, KeywordBody, KeywordItem, PublicationSettings } from "../api/dictionary-api";

export type KeywordDraft = KeywordBody;

export const VARIANT_FIELDS = [
  { key: "synonyms", label: "동의어" },
  { key: "typos", label: "오타" },
  { key: "abbreviations", label: "축약어" },
] as const;

/** 대상이 없어졌거나(D-04) 동시 수정·삭제에 밀린(D-25) 응답. 409 D-21(중복)과는 resultCode 로만 구분된다. */
export const STALE_RESULT_CODES = ["D-04", "D-25"];

/** 서버 계약: 카테고리 이름 1~50자, 키워드·변형어 1~100자. */
export const CATEGORY_NAME_MAX = 50;
export const TERM_MAX = 100;

export const EMPTY_KEYWORD_DRAFT: KeywordDraft = { keyword: "", synonyms: [], typos: [], abbreviations: [] };

export const toKeywordDraft = ({ keyword, synonyms, typos, abbreviations }: KeywordItem): KeywordDraft => ({ keyword, synonyms, typos, abbreviations });

// 앞뒤 공백만 지운다. 대소문자·중간 공백은 입력 그대로 두고, 중복 판정은 서버가 한다.
const trimTerms = (terms: string[]) => terms.map((term) => term.trim()).filter(Boolean);

export const toKeywordBody = (draft: KeywordDraft): KeywordBody => ({
  keyword: draft.keyword.trim(),
  synonyms: trimTerms(draft.synonyms),
  typos: trimTerms(draft.typos),
  abbreviations: trimTerms(draft.abbreviations),
});

/** 활성 버전보다 높거나 활성 버전이 없으면 발행, 낮으면 롤백, 같으면 다시 발행. */
export function publishActionLabel(version: number, activeVersion: number | undefined) {
  if (activeVersion === undefined || version > activeVersion) return "발행";
  return version < activeVersion ? "롤백" : "다시 발행";
}

/** 바뀐 설정만 담는다. 경로는 앞뒤 공백만 지운다. 바뀐 것이 없으면 null. */
export function toSettingsPatch(original: PublicationSettings, draft: PublicationSettings): Partial<PublicationSettings> | null {
  const patch: Partial<PublicationSettings> = {};
  const s3Prefix = draft.s3Prefix.trim();
  if (s3Prefix !== original.s3Prefix) patch.s3Prefix = s3Prefix;
  if (draft.scheduleEnabled !== original.scheduleEnabled) patch.scheduleEnabled = draft.scheduleEnabled;
  if (draft.scheduleIntervalMinutes !== original.scheduleIntervalMinutes) patch.scheduleIntervalMinutes = draft.scheduleIntervalMinutes;
  return Object.keys(patch).length ? patch : null;
}

export const HISTORY_ACTION_LABELS: Record<HistoryItem["action"], string> = { PUBLISH: "발행", ROLLBACK: "롤백", SCHEDULED: "스케줄" };

/** 서버 LocalDateTime 문자열을 분 단위까지 보여준다. */
// ponytail: 오프셋 없는 KST LocalDateTime 을 가정한 문자열 자르기. 서버가 오프셋을 붙이면 dayjs 변환으로 바꾼다.
export const formatDateTime = (value: string) => value.replace("T", " ").slice(0, 16);
