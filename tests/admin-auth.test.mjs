import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { isAdminAuthEnabled, safeReturnTo, serviceOrigin } from "../app/server/auth/auth-policy.ts";
import { startTestServer, TEST_ADMIN_COOKIE, TEST_ADMIN_USER, TEST_BROKEN_COOKIE, TEST_PENDING_COOKIE } from "./server-test-helper.mjs";

let server;
test.before(async () => { server = await startTestServer(); });
test.after(async () => server?.stop());
const apiPaths = ["/api/amplitude/dashboard", "/api/amplitude/metrics?refresh=1", "/api/amplitude/metrics/export?format=csv", "/api/amplitude/metrics/export?format=json"];
const request = (path, cookie, init = {}) => fetch(`${server.baseUrl}${path}`, { redirect: "manual", ...init, headers: { ...(cookie ? { cookie } : {}), ...init.headers } });

test("Google login is opt-in; disabled mode renders anonymously but still relays /admin/**", async () => {
  for (const value of ["", "false", "0", "TRUE", "invalid"]) assert.equal(isAdminAuthEnabled(value), false);
  assert.equal(isAdminAuthEnabled("true"), true);
  const open = await startTestServer({ ADMIN_AUTH_ENABLED: "false", AMPLITUDE_API_KEY: "", AMPLITUDE_SECRET_KEY: "", INSTAGRAM_ACCESS_TOKEN: "" });
  try {
    const response = await fetch(`${open.baseUrl}/?view=instagram`, { redirect: "manual" });
    assert.equal(response.status, 200);
    const html = await response.text();
    assert.match(html, /Neki/);
    assert.doesNotMatch(html, /Google로 로그인|로그아웃|테스트 운영자|admin@neki.example/);
    const login = await fetch(`${open.baseUrl}/login?returnTo=%2F%3Fview%3Dinstagram`, { redirect: "manual" });
    assert.equal(login.status, 307);
    assert.equal(new URL(login.headers.get("location"), open.baseUrl).search, "?view=instagram");
    for (const path of ["/api/instagram/metrics", "/api/amplitude/metrics"]) {
      const result = await fetch(`${open.baseUrl}${path}`);
      assert.equal(result.status, 503); // Provider configuration, not an authentication block.
      assert.doesNotMatch(await result.text(), /authentication_required|auth_not_configured/);
    }
    // 게이트가 꺼져 있어도 /admin/** 의 인가는 Spring 이 한다.
    const me = await fetch(`${open.baseUrl}/admin/auth/me`, { redirect: "manual" });
    assert.equal(me.status, 401);
    assert.equal((await me.json()).message, "로그인이 필요합니다.");
  } finally { await open.stop(); }
});

test("return destinations preserve admin filters and reject open redirects/auth loops", () => {
  assert.equal(safeReturnTo("/?view=instagram&igStart=2026-11-01&igEnd=2026-11-30#posts"), "/?view=instagram&igStart=2026-11-01&igEnd=2026-11-30#posts");
  for (const value of ["https://evil.example/", "//evil.example/", "/\\evil.example/", "/login", "/admin/auth/me", "/%2f%2fevil.example", ["/"], "/\n"]) assert.equal(safeReturnTo(value), "/");
});

test("service origins accept only http(s) URLs", () => {
  assert.equal(serviceOrigin("http://neki-admin-api-service:8081"), "http://neki-admin-api-service:8081");
  assert.equal(serviceOrigin(" https://api.example/ "), "https://api.example");
  for (const value of [undefined, "", "neki-admin-api-service:8081", "ftp://api.example", "javascript:alert(1)"]) assert.equal(serviceOrigin(value), null);
});

test("/admin/** is relayed with cookie, query and body and bypasses the Next login gate", async () => {
  const body = JSON.stringify({ name: "네키", supportsQr: true });
  const response = await request("/admin/brand/search?keyword=%EB%84%A4%ED%82%A4&page=2", TEST_ADMIN_COOKIE, { method: "POST", headers: { "content-type": "application/json" }, body });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { method: "POST", url: "/admin/brand/search?keyword=%EB%84%A4%ED%82%A4&page=2", cookie: TEST_ADMIN_COOKIE, body });
  const anonymous = await request("/admin/brand");
  assert.equal(anonymous.status, 200); // 가짜 upstream 의 응답이며 /login 리다이렉트가 아니다.
  assert.equal((await anonymous.json()).cookie, "");
});

test("upstream redirects stay unfollowed with relative Location and every Set-Cookie", async () => {
  const response = await request("/admin/login/oauth2/code/google?code=c&state=s");
  assert.equal(response.status, 302);
  assert.equal(response.headers.get("location"), "/");
  assert.deepEqual(response.headers.getSetCookie(), ["ADMINSESSION=rotated; Path=/; HttpOnly; SameSite=Lax", "OAUTH_STATE=; Max-Age=0; Path=/"]);
});

test("/file/image/** reaches the public API at the same path", async () => {
  const response = await request("/file/image/a/b.webp");
  assert.equal(response.status, 200);
  assert.equal((await response.json()).url, "/file/image/a/b.webp");
});

test("missing or invalid upstream URLs answer 503 JSON and block login", async () => {
  const isolated = await startTestServer({ NEKI_ADMIN_API_BASE_URL: "", NEKI_API_BASE_URL: "ftp://images.example" });
  try {
    for (const path of ["/admin/auth/me", "/file/image/a/b.webp"]) {
      const response = await fetch(`${isolated.baseUrl}${path}`, { redirect: "manual" });
      assert.equal(response.status, 503, path);
      assert.equal(response.headers.get("cache-control"), "no-store");
      assert.deepEqual(await response.json(), { code: "admin_api_not_configured", message: "관리자 API가 연결되지 않았습니다." });
    }
    const metrics = await fetch(`${isolated.baseUrl}/api/amplitude/metrics`, { headers: { cookie: TEST_ADMIN_COOKIE } });
    assert.equal(metrics.status, 503);
    assert.equal((await metrics.json()).code, "auth_not_configured");
    const html = await (await fetch(`${isolated.baseUrl}/login`)).text();
    assert.match(html, /로그인 설정을 확인/);
    assert.match(html, /aria-disabled="true"/);
    assert.doesNotMatch(html, /href="\/admin\/oauth2\/authorization\/google"/);
  } finally { await isolated.stop(); }
});

test("anonymous pages redirect to login before rendering the admin shell and preserve filters", async () => {
  const response = await request("/?view=instagram&igStart=2026-11-01&igEnd=2026-11-30");
  assert.equal(response.status, 307);
  const target = new URL(response.headers.get("location"), server.baseUrl);
  assert.equal(target.pathname, "/login");
  assert.equal(target.searchParams.get("returnTo"), "/?view=instagram&igStart=2026-11-01&igEnd=2026-11-30");
  assert.doesNotMatch(await response.text(), /운영 데이터를 불러오고|Amplitude 지표/);
  const login = await request("/login");
  assert.equal(login.status, 200);
  const html = await login.text();
  assert.match(html, /Google로 로그인/);
  assert.match(html, /href="\/admin\/oauth2\/authorization\/google"/);
});

test("every data/export API rejects anonymous and spoofed-header requests", async () => {
  for (const path of apiPaths) {
    const response = await request(path, undefined, { headers: { "x-middleware-subrequest": "proxy:proxy:proxy:proxy:proxy", "oai-authenticated-user-email": TEST_ADMIN_USER.email, "x-forwarded-user": TEST_ADMIN_USER.email } });
    assert.equal(response.status, 401, path);
    assert.equal((await response.json()).code, "authentication_required");
    assert.match(response.headers.get("cache-control"), /no-store/);
  }
});

test("admin sessions render the shell with the Spring identity", async () => {
  const response = await request("/?view=brands", TEST_ADMIN_COOKIE);
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /테스트 운영자/);
  assert.match(html, /admin@neki.example/);
  assert.doesNotMatch(html, /Super Admin|네키 운영자/);
  const login = await request("/login?returnTo=%2F%3Fview%3Dbrands", TEST_ADMIN_COOKIE);
  assert.equal(login.status, 307);
  assert.equal(new URL(login.headers.get("location"), server.baseUrl).search, "?view=brands");
});

test("logged-in accounts without ADMIN see the pending state, not the shell or data", async () => {
  const page = await request("/", TEST_PENDING_COOKIE);
  assert.equal(page.status, 307);
  assert.equal(new URL(page.headers.get("location"), server.baseUrl).searchParams.get("error"), "admin_access_denied");
  const html = await (await request("/login?error=admin_access_denied", TEST_PENDING_COOKIE)).text();
  assert.match(html, /관리자 승인 대기 중입니다/);
  assert.match(html, /다시 확인/);
  assert.match(html, /로그아웃/);
  assert.doesNotMatch(html, /Google로 로그인/);
  for (const path of apiPaths) {
    const response = await request(path, TEST_PENDING_COOKIE);
    assert.equal(response.status, 403, path);
    assert.equal((await response.json()).code, "admin_pending");
  }
});

test("an unavailable admin API fails closed with 503, not anonymous access", async () => {
  const response = await request("/api/amplitude/metrics", TEST_BROKEN_COOKIE);
  assert.equal(response.status, 503);
  assert.equal((await response.json()).code, "auth_unavailable");
  const page = await request("/", TEST_BROKEN_COOKIE);
  assert.equal(page.status, 307);
  assert.equal(new URL(page.headers.get("location"), server.baseUrl).searchParams.get("error"), "configuration");
});

test("each data handler owns its guard even if Proxy is skipped", async () => {
  for (const route of ["amplitude/dashboard", "amplitude/metrics", "amplitude/metrics/export"]) {
    const source = await readFile(new URL(`../app/api/${route}/route.ts`, import.meta.url), "utf8");
    assert.match(source, /await requireAdminApi\(request\)/);
    const handler = source.slice(source.indexOf("export async function GET"));
    assert.ok(handler.indexOf("await requireAdminApi(request)") < handler.indexOf("  try {"));
  }
});
