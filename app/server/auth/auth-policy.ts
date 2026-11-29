// Google login is temporarily opt-in in both local and deployed environments.
export function isAdminAuthEnabled(value = process.env.ADMIN_AUTH_ENABLED): boolean {
  return value === "true";
}

// 내부 서비스 주소(NEKI_ADMIN_API_BASE_URL, NEKI_API_BASE_URL)는 http(s) origin 으로만 쓴다.
export function serviceOrigin(value: unknown): string | null {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value.trim());
    return url.protocol === "http:" || url.protocol === "https:" ? url.origin : null;
  } catch { return null; }
}

// Only the existing admin entrypoint is a valid post-login destination.
export function safeReturnTo(value: unknown): string {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//") || /[\\\u0000-\u001f\u007f]/.test(value)) return "/";
  try {
    const url = new URL(value, "https://admin.invalid");
    return url.origin === "https://admin.invalid" && url.pathname === "/" ? `${url.pathname}${url.search}${url.hash}` : "/";
  } catch { return "/"; }
}

export function loginPath(returnTo: unknown, error?: string): string {
  const params = new URLSearchParams({ returnTo: safeReturnTo(returnTo) });
  if (error) params.set("error", error);
  return `/login?${params}`;
}
