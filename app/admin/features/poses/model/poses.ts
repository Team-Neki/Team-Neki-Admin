// Node 테스트가 직접 import 하므로 다른 모듈을 import 하지 않는다.

export const HEAD_COUNTS = ["ONE", "TWO", "THREE", "FOUR", "FIVE_OR_MORE"] as const;
export type HeadCount = typeof HEAD_COUNTS[number];
export const RELATIONS = ["FRIEND", "COUPLE", "SSUM"] as const;
export type Relation = typeof RELATIONS[number];

export const headCountLabel: Record<HeadCount, string> = { ONE: "1인", TWO: "2인", THREE: "3인", FOUR: "4인", FIVE_OR_MORE: "5인 이상" };
export const relationLabel: Record<Relation, string> = { FRIEND: "친구", COUPLE: "커플", SSUM: "썸" };

export const POSE_PAGE_SIZE = 24;
export const MAX_POSE_MEMO_LENGTH = 255;

export type HeadCountFilter = HeadCount | "all";
export type PoseFilter = { headCount: HeadCountFilter; relation: Relation | "all"; page: number };
export type PoseUploadDraft = { headCount: HeadCount; relation?: Relation; memo: string };

/** 관계는 2인 포즈에만 붙으므로 전체·2인에서만 관계로 거른다. */
export const allowsRelation = (headCount: HeadCountFilter) => headCount === "all" || headCount === "TWO";

/** 화면 필터(1부터 시작하는 페이지)를 `GET /admin/pose` 쿼리(0부터 시작)로 바꾼다. */
export const toPoseListQuery = ({ headCount, relation, page }: PoseFilter) => ({
  headCount: headCount === "all" ? undefined : headCount,
  relation: relation === "all" ? undefined : relation,
  page: page - 1,
  size: POSE_PAGE_SIZE,
});

/** 같은 인원·관계·메모를 storageKey 마다 붙인 `POST /admin/pose` 본문. 관계를 2인 외에 보내면 요청 전체가 400 이다. */
export const toUploadBody = (storageKeys: string[], { headCount, relation, memo }: PoseUploadDraft) => ({
  uploads: storageKeys.map((storageKey) => ({
    storageKey,
    headCount,
    memo: memo.trim() || undefined,
    relation: headCount === "TWO" ? relation : undefined,
  })),
});
