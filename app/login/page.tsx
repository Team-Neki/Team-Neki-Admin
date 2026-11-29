import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { LoginScreen } from "../admin/features/auth";
import { getAdminAccess } from "../server/auth/admin-access";
import { safeReturnTo, serviceOrigin } from "../server/auth/auth-policy";

export const metadata: Metadata = { title: "로그인 — Neki Admin" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const access = await getAdminAccess(await headers());
  if (access.ok) redirect(safeReturnTo(params.returnTo));
  // 403 은 Google 로그인은 됐지만 아직 ADMIN 권한이 없는 승인 대기 상태다.
  const pending = access.status === 403;
  return <LoginScreen configured={Boolean(serviceOrigin(process.env.NEKI_ADMIN_API_BASE_URL))} pending={pending} error={pending ? "admin_access_denied" : typeof params.error === "string" ? params.error : undefined} />;
}
