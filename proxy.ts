import { NextRequest, NextResponse } from "next/server";
import { accessError, getAdminAccess } from "./app/server/auth/admin-access";
import { loginPath, serviceOrigin } from "./app/server/auth/auth-policy";

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  // Spring 이 인가하는 경로는 Next 로그인 게이트 없이 그대로 중계한다.
  // 외부 rewrite 는 본문·Cookie 를 넘기고 상태 코드·Set-Cookie·Location 을 보존하며 리다이렉트를 따라가지 않는다.
  if (pathname.startsWith("/admin/") || pathname.startsWith("/file/image/")) {
    const origin = serviceOrigin(pathname.startsWith("/admin/") ? process.env.NEKI_ADMIN_API_BASE_URL : process.env.NEKI_API_BASE_URL);
    if (!origin) return Response.json({ code: "admin_api_not_configured", message: "관리자 API가 연결되지 않았습니다." }, { status: 503, headers: { "Cache-Control": "no-store" } });
    return NextResponse.rewrite(new URL(`${pathname}${search}`, origin));
  }
  if (pathname === "/login") {
    const response = NextResponse.next();
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  }
  if (pathname.startsWith("/_next/") || pathname.startsWith("/poses/") || ["/icon.png", "/apple-icon.png", "/og.png", "/favicon.ico"].includes(pathname)) return NextResponse.next();
  const access = await getAdminAccess(request.headers);
  if (!access.ok) {
    if (pathname.startsWith("/api/")) return accessError(access);
    return NextResponse.redirect(new URL(loginPath(`${pathname}${search}`, access.status === 403 ? "admin_access_denied" : access.status === 503 ? "configuration" : undefined), request.url));
  }
  const response = NextResponse.next();
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export const config = { matcher: ["/((?!_next/static|_next/image).*)"] };
