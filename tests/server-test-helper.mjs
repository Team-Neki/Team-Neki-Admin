import { spawn } from "node:child_process";
import { createServer as createHttpServer } from "node:http";
import { createServer } from "node:net";
import { fileURLToPath } from "node:url";

const projectRoot = fileURLToPath(new URL("../", import.meta.url));
const sessions = new Set();

export const TEST_ADMIN_COOKIE = "ADMINSESSION=test-admin";
export const TEST_PENDING_COOKIE = "ADMINSESSION=test-pending";
export const TEST_BROKEN_COOKIE = "ADMINSESSION=test-broken";
export const TEST_ADMIN_USER = { userId: 1, email: "admin@neki.example", name: "테스트 운영자" };

export async function fetchWithTestSession(input, init = {}) {
  const headers = new Headers(init.headers);
  if (sessions.has(new URL(input).origin) && !headers.has("cookie")) headers.set("cookie", TEST_ADMIN_COOKIE);
  return fetch(input, { ...init, headers });
}

const send = (response, status, body, headers = {}) => {
  response.writeHead(status, { "content-type": "application/json", ...headers });
  response.end(JSON.stringify(body));
};

// Spring apps/admin·apps/api 를 흉내 내는 가짜 서버. 세션 판정은 ADMINSESSION 쿠키 값으로만 한다.
const startFakeAdminApi = () => new Promise((resolve) => {
  const server = createHttpServer(async (request, response) => {
    const chunks = [];
    for await (const chunk of request) chunks.push(chunk);
    const cookie = request.headers.cookie ?? "";
    const url = new URL(request.url, "http://fake");
    if (url.pathname === "/admin/auth/me") {
      if (cookie.includes(TEST_ADMIN_COOKIE)) return send(response, 200, { resultCode: "SUCCESS", message: "ok", data: { ...TEST_ADMIN_USER, admin: true } });
      if (cookie.includes(TEST_PENDING_COOKIE)) return send(response, 200, { resultCode: "SUCCESS", message: "ok", data: { userId: 2, email: "pending@neki.example", name: "승인 대기자", admin: false } });
      if (cookie.includes(TEST_BROKEN_COOKIE)) return send(response, 500, { resultCode: "ERROR", message: "boom" });
      return send(response, 401, { resultCode: "UNAUTHORIZED", message: "로그인이 필요합니다." });
    }
    if (url.pathname === "/admin/login/oauth2/code/google") {
      response.writeHead(302, { location: "/", "set-cookie": ["ADMINSESSION=rotated; Path=/; HttpOnly; SameSite=Lax", "OAUTH_STATE=; Max-Age=0; Path=/"] });
      return response.end();
    }
    send(response, 200, { method: request.method, url: request.url, cookie, body: Buffer.concat(chunks).toString() });
  });
  server.listen(0, "127.0.0.1", () => resolve(server));
});

const getFreePort = () => new Promise((resolve, reject) => {
  const server = createServer();
  server.once("error", reject);
  server.listen(0, "127.0.0.1", () => {
    const address = server.address();
    if (!address || typeof address === "string") {
      server.close();
      reject(new Error("테스트 서버 포트를 할당하지 못했습니다."));
      return;
    }
    server.close((error) => error ? reject(error) : resolve(address.port));
  });
});

const waitForReady = async (baseUrl, child, readLogs) => {
  for (let attempt = 0; attempt < 80; attempt += 1) {
    if (child.exitCode !== null) throw new Error(`Next 테스트 서버가 종료되었습니다.\n${readLogs()}`);
    try {
      const response = await fetch(`${baseUrl}/login`);
      if (response.ok) return;
    } catch {
      // 서버가 포트를 열 때까지 짧게 재시도합니다.
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(`Next 테스트 서버 시작 시간이 초과되었습니다.\n${readLogs()}`);
};

export const startTestServer = async (environment = {}) => {
  const [port, fakeApi] = await Promise.all([getFreePort(), startFakeAdminApi()]);
  const baseUrl = `http://127.0.0.1:${port}`;
  const fakeApiUrl = `http://127.0.0.1:${fakeApi.address().port}`;
  const logs = [];
  const child = spawn(process.execPath, [".next/standalone/server.js"], {
    cwd: projectRoot,
    env: {
      ...process.env,
      HOSTNAME: "127.0.0.1",
      PORT: String(port),
      ADMIN_AUTH_ENABLED: "true",
      NEKI_ADMIN_API_BASE_URL: fakeApiUrl,
      NEKI_API_BASE_URL: fakeApiUrl,
      ...environment,
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  child.stdout.on("data", (chunk) => logs.push(chunk.toString()));
  child.stderr.on("data", (chunk) => logs.push(chunk.toString()));
  const closeFakeApi = () => { fakeApi.close(); fakeApi.closeAllConnections(); };

  try {
    await waitForReady(baseUrl, child, () => logs.join(""));
  } catch (error) {
    child.kill("SIGKILL");
    closeFakeApi();
    throw error;
  }
  sessions.add(baseUrl);

  return {
    baseUrl,
    cookie: TEST_ADMIN_COOKIE,
    async stop() {
      sessions.delete(baseUrl);
      closeFakeApi();
      if (child.exitCode !== null) return;
      child.kill("SIGTERM");
      await Promise.race([
        new Promise((resolve) => child.once("exit", resolve)),
        new Promise((resolve) => setTimeout(resolve, 2_000)),
      ]);
      if (child.exitCode === null) child.kill("SIGKILL");
    },
  };
};
