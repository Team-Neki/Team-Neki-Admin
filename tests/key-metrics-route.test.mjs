import assert from "node:assert/strict";
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import { startTestServer, fetchWithTestSession as fetch } from "./server-test-helper.mjs";

let providerServer;
let server;
let cacheDirectory;
const providerPaths = [];

// Amplitude 응답 모양만 흉내 낸다. 값은 계산 경로를 확인할 만큼만 둔다.
const startProviderServer = () => new Promise((resolve, reject) => {
  const provider = createServer((request, response) => {
    const url = new URL(request.url ?? "/", "http://provider.test");
    providerPaths.push(url.pathname);
    response.setHeader("content-type", "application/json");
    if (url.pathname === "/api/2/events/segmentation") {
      response.end(JSON.stringify({ data: {
        xValues: ["2026-12-07", "2026-12-14"],
        series: [[8, 10], [2, 1]],
        seriesLabels: [[0, "matched"], [0, "unmatched"]],
        seriesCollapsed: [[{ value: 12 }], [{ value: 3 }]],
      } }));
      return;
    }
    if (url.pathname === "/api/2/funnels") {
      response.end(JSON.stringify({ data: [{ cumulativeRaw: [10, 5, 2], medianTransTimes: [0, 20_000, 0] }] }));
      return;
    }
    if (url.pathname === "/api/2/retention") {
      response.end(JSON.stringify({ data: { series: [{ combined: [{ count: 10, outof: 10 }, { count: 10, outof: 10 }, { count: 4, outof: 10 }, { count: 3, outof: 10 }, { count: 2, outof: 10 }, { count: 1, outof: 10 }] }] } }));
      return;
    }
    response.statusCode = 404;
    response.end(JSON.stringify({ error: "not_found" }));
  });
  provider.once("error", reject);
  provider.listen(0, "127.0.0.1", () => resolve(provider));
});

test.before(async () => {
  providerServer = await startProviderServer();
  cacheDirectory = await mkdtemp(join(tmpdir(), "neki-key-metrics-cache-"));
  server = await startTestServer({
    AMPLITUDE_API_KEY: "test-api-key",
    AMPLITUDE_SECRET_KEY: "test-secret-key",
    AMPLITUDE_API_BASE_URL: `http://127.0.0.1:${providerServer.address().port}`,
    AMPLITUDE_TIME_ZONE: "Asia/Seoul",
    AMPLITUDE_CACHE_DIR: cacheDirectory,
  });
});

test.after(async () => {
  await server?.stop();
  await new Promise((resolve) => providerServer?.close(resolve));
  if (cacheDirectory) await rm(cacheDirectory, { recursive: true, force: true });
});

test("requires an admin session", async () => {
  const response = await globalThis.fetch(`${server.baseUrl}/api/amplitude/key-metrics`);
  assert.equal(response.status, 401);
});

test("syncs in the background, stores the snapshot, and blocks an immediate re-sync", async () => {
  let payload = await (await fetch(`${server.baseUrl}/api/amplitude/key-metrics`)).json();
  for (let attempt = 0; attempt < 200 && !payload.data; attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 100));
    payload = await (await fetch(`${server.baseUrl}/api/amplitude/key-metrics`)).json();
  }
  assert.equal(payload.lastError, null);
  const { data } = payload;
  assert.ok(data, "스냅샷이 만들어져야 한다");
  for (const unit of ["day", "week", "month"]) assert.equal(data.series[unit].length, 2);
  assert.equal(data.series.week[0].values.installs, 8);
  assert.deepEqual(data.searchDaily[1], { period: "2026-12-14", matched: 10, unmatched: 1 });
  assert.deepEqual(data.funnels.map((funnel) => funnel.tab), ["map", "pose", "archiving"]);
  assert.deepEqual(data.funnels[0].steps.map((step) => step.pctFirst), [100, 50, 20]);
  assert.deepEqual(data.retention.week[0].rows[0], { n: 1, retained: 4, pct: 40 });
  assert.equal(data.retention.month[0].rows.length, 3);
  assert.equal(data.hourly.length, 168);
  assert.deepEqual(data.search30, { matched: 12, unmatched: 3 });
  assert.ok(Array.isArray(data.releases));
  assert.ok(providerPaths.includes("/api/2/retention"));

  const files = await readdir(join(cacheDirectory, "key-metrics"));
  assert.equal(files.length, 1);
  assert.doesNotMatch(await readFile(join(cacheDirectory, "key-metrics", files[0]), "utf8"), /test-api-key|test-secret-key/);

  const again = await fetch(`${server.baseUrl}/api/amplitude/key-metrics`, { method: "POST" });
  assert.equal(again.status, 429);
  assert.ok((await again.json()).retryAfter > 0);
});

test("refreshes on its own schedule without anyone opening the page", async () => {
  const directory = await mkdtemp(join(tmpdir(), "neki-key-metrics-schedule-"));
  const scheduled = await startTestServer({
    AMPLITUDE_API_KEY: "test-api-key",
    AMPLITUDE_SECRET_KEY: "test-secret-key",
    AMPLITUDE_API_BASE_URL: `http://127.0.0.1:${providerServer.address().port}`,
    AMPLITUDE_TIME_ZONE: "Asia/Seoul",
    AMPLITUDE_CACHE_DIR: directory,
    KEY_METRICS_CHECK_MS: "200",
  });
  try {
    const stored = async () => (await readdir(join(directory, "key-metrics")).catch(() => [])).filter((name) => name.endsWith(".json"));
    for (let attempt = 0; attempt < 200 && !(await stored()).length; attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    assert.equal((await stored()).length, 1);
    // 예약으로 받은 값을 API 라우트가 그대로 본다. 쿨다운이 남아 있으면 메모리 상태를 함께 쓰는 것이다.
    const payload = await (await fetch(`${scheduled.baseUrl}/api/amplitude/key-metrics`)).json();
    assert.ok(payload.data);
    assert.ok(payload.syncing || payload.cooldownRemaining > 0);
  } finally {
    await scheduled.stop();
    await rm(directory, { recursive: true, force: true });
  }
});
