import { Button, Result } from "antd";
import { ADMIN_LOGIN_PATH, AdminApiError } from "../api/admin-api-client";

/** 관리자 API 조회 실패를 로그인 필요·승인 대기·일반 오류로 나눠 보여준다. */
export function AdminApiStatePanel({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const status = error instanceof AdminApiError ? error.status : 0;
  if (status === 401) {
    return <Result status="info" title="로그인이 필요합니다" extra={<Button type="primary" href={ADMIN_LOGIN_PATH}>Google로 로그인</Button>} />;
  }
  if (status === 403) {
    return <Result status="warning" title="관리자 승인 대기 중입니다" extra={<Button onClick={onRetry}>다시 확인</Button>} />;
  }
  return (
    <Result
      status="error"
      title="데이터를 불러오지 못했습니다"
      subTitle={error instanceof Error ? error.message : undefined}
      extra={<Button onClick={onRetry}>다시 시도</Button>}
    />
  );
}
