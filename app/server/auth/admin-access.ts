import "server-only";
import type { AdminUser } from "../../admin/types";
import { isAdminAuthEnabled, serviceOrigin } from "./auth-policy";

type AdminAccess = { ok: true; user: AdminUser | null } | { ok: false; status: 401 | 403 | 503; code: string; message: string };
type AdminMe = { data?: { email?: unknown; name?: unknown; admin?: unknown } | null };

const denied = (status: 401 | 403 | 503, code: string, message: string): AdminAccess => ({ ok: false, status, code, message });

// 세션과 ADMIN 권한은 Spring admin 이 판정한다. 브라우저 Cookie 만 실어 /admin/auth/me 로 확인한다.
export async function getAdminAccess(headers: Headers): Promise<AdminAccess> {
  if (!isAdminAuthEnabled()) return { ok: true, user: null };
  const origin = serviceOrigin(process.env.NEKI_ADMIN_API_BASE_URL);
  if (!origin) return denied(503, "auth_not_configured", "로그인 설정을 확인해 주세요.");
  try {
    const cookie = headers.get("cookie");
    const response = await fetch(`${origin}/admin/auth/me`, { headers: cookie ? { cookie } : {}, cache: "no-store", signal: AbortSignal.timeout(5_000) });
    if (response.status === 401) return denied(401, "authentication_required", "로그인이 필요합니다.");
    if (!response.ok) throw new Error(`admin_me_${response.status}`);
    const { data } = await response.json() as AdminMe;
    if (data?.admin === false) return denied(403, "admin_pending", "관리자 승인 대기 중입니다.");
    if (data?.admin !== true || typeof data.email !== "string") throw new Error("admin_me_invalid");
    return { ok: true, user: { email: data.email, name: typeof data.name === "string" && data.name ? data.name : data.email } };
  } catch {
    return denied(503, "auth_unavailable", "로그인 상태를 확인하지 못했습니다. 다시 시도해 주세요.");
  }
}

export function accessError(access: Extract<AdminAccess, { ok: false }>): Response {
  return Response.json({ code: access.code, message: access.message }, { status: access.status, headers: { "Cache-Control": "private, no-store", Vary: "Cookie" } });
}

export async function requireAdminApi(request: Request): Promise<Response | null> {
  const access = await getAdminAccess(request.headers);
  return access.ok ? null : accessError(access);
}
