import { App } from "antd";
import { AdminApiError } from "../../../shared/api/admin-api-client";
import {
  bulkUpsertKeywords,
  createCategory,
  createKeyword,
  createVersion,
  deleteCategory,
  deleteKeyword,
  publishVersion,
  renameCategory,
  updateKeyword,
  updatePublication,
  type BulkKeywordRow,
  type PublicationSettings,
} from "../api/dictionary-api";
import { STALE_RESULT_CODES, toKeywordBody, type KeywordDraft } from "./dictionary";

/**
 * 사전·발행 변경 요청과 결과 알림. 실패하면 서버 메시지를 띄우고 undefined 를 돌려줘 입력 모달이 열린 채로 남는다.
 * 대상이 이미 지워졌거나(D-04) 다른 요청이 먼저 바꿨으면(D-25) onStale 로 화면이 목록을 다시 읽게 한다.
 */
export function useDictionaryActions(onStale?: () => void) {
  const { message } = App.useApp();

  const run = async <T>(request: () => Promise<T>, done: string | ((data: T) => string | undefined)) => {
    try {
      const data = await request();
      const text = typeof done === "string" ? done : done(data);
      if (text) message.success(text);
      return { data };
    } catch (error) {
      message.error(error instanceof Error ? error.message : "요청을 처리하지 못했습니다.");
      if (error instanceof AdminApiError && error.code && STALE_RESULT_CODES.includes(error.code)) onStale?.();
      return undefined;
    }
  };

  return {
    addCategory: (name: string) => run(() => createCategory(name.trim()), "카테고리를 추가했습니다."),
    renameCategory: (id: number, name: string) => run(() => renameCategory(id, name.trim()), "카테고리 이름을 바꿨습니다."),
    removeCategory: (id: number) => run(() => deleteCategory(id), "카테고리를 삭제했습니다."),
    saveKeyword: (categoryId: number, keywordId: number | undefined, draft: KeywordDraft) => keywordId === undefined
      ? run(() => createKeyword(categoryId, toKeywordBody(draft)), "키워드를 추가했습니다.")
      : run(() => updateKeyword(keywordId, toKeywordBody(draft)), "키워드를 수정했습니다."),
    // 오류가 있으면 아무것도 저장되지 않으므로 성공 알림을 띄우지 않고 화면이 오류 목록을 보여 준다.
    uploadKeywords: (rows: BulkKeywordRow[]) => run(() => bulkUpsertKeywords(rows), (data) => data.errors.length ? undefined : `키워드 ${data.created}개를 추가하고 ${data.updated}개를 수정했습니다.`),
    removeKeyword: (id: number) => run(() => deleteKeyword(id), "키워드를 삭제했습니다."),
    saveSettings: (patch: Partial<PublicationSettings>) => run(() => updatePublication(patch), "발행 설정을 저장했습니다."),
    createVersion: (note: string) => run(() => createVersion(note.trim()), "버전을 만들었습니다."),
    // 요청만 접수되므로 결과는 몇 분 안에 이력에 남는다
    publish: (version: number, label: string) => run(() => publishVersion(version), `${label}을 요청했습니다. 결과는 발행 이력에서 확인해 주세요.`),
  };
}
