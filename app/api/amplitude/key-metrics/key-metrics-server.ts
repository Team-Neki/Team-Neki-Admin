import "server-only";

import type { KeyMetricsSnapshot, KeyMetricsStatus } from "../../../admin/types";
import { AmplitudeApiError, getAmplitudeRuntime } from "../amplitude-client";
import { todayInTimeZone } from "../amplitude-dates";
import { readAmplitudeRangeCache, writeAmplitudeRangeCache } from "../amplitude-file-cache";
import { loadKeyMetrics } from "./key-metrics-loader";

// 한 번 받는 데 Amplitude 요청이 60개쯤이라 몇 분 걸린다. 화면을 붙잡지 않고 서버가 뒤에서 받고, 화면은 상태를 다시 묻는다.
const COOLDOWN_MS = 5 * 60_000;
const DAILY_REFRESH_HOUR = 7;

let snapshot: KeyMetricsSnapshot | null = null;
let cacheLoaded = false;
let syncing: Promise<void> | null = null;
let lastStartedAt = 0;
let lastError: string | null = null;

const isSnapshot = (value: unknown): value is KeyMetricsSnapshot => {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<KeyMetricsSnapshot>;
  return typeof candidate.syncedAt === "string"
    && typeof candidate.today === "string"
    && Array.isArray(candidate.series?.day)
    && Array.isArray(candidate.series?.month)
    && Array.isArray(candidate.funnels)
    && Array.isArray(candidate.retention?.month)
    && Array.isArray(candidate.searchDaily)
    && Array.isArray(candidate.releases)
    && Array.isArray(candidate.hourly);
};

const cacheKey = (projectCacheKey: string) => `${projectCacheKey}|key-metrics`;

const hourIn = (timeZone: string) =>
  Number(new Intl.DateTimeFormat("en-US", { timeZone, hour: "numeric", hourCycle: "h23" }).format(new Date()));

const cooldownRemaining = () => Math.max(0, Math.ceil((lastStartedAt + COOLDOWN_MS - Date.now()) / 1000));

const status = (): KeyMetricsStatus => ({
  data: snapshot,
  syncing: syncing !== null,
  lastError,
  cooldownRemaining: syncing ? 0 : cooldownRemaining(),
});

const ensureCacheLoaded = async (projectCacheKey: string) => {
  if (cacheLoaded) return;
  cacheLoaded = true;
  snapshot = await readAmplitudeRangeCache("key-metrics", cacheKey(projectCacheKey), isSnapshot, false);
};

const startSync = (projectCacheKey: string, today: string, force: boolean) => {
  lastStartedAt = Date.now();
  lastError = null;
  syncing = loadKeyMetrics({ today, force })
    .then(async (data) => {
      snapshot = data;
      await writeAmplitudeRangeCache("key-metrics", cacheKey(projectCacheKey), data, true, 0);
    })
    .catch((error: unknown) => {
      lastError = error instanceof AmplitudeApiError ? error.message : "Amplitude 지표를 받아오지 못했습니다.";
    })
    .finally(() => {
      syncing = null;
    });
};

// 조회: 저장된 값을 돌려주고, 아직 없거나 오늘 아침 갱신 전이면 뒤에서 받기 시작한다
export const getKeyMetricsStatus = async (): Promise<KeyMetricsStatus> => {
  const runtime = getAmplitudeRuntime();
  await ensureCacheLoaded(runtime.projectCacheKey);
  const today = todayInTimeZone(runtime.timeZone);
  const stale = !snapshot || (snapshot.today < today && hourIn(runtime.timeZone) >= DAILY_REFRESH_HOUR);
  if (stale && !syncing && cooldownRemaining() === 0) startSync(runtime.projectCacheKey, today, false);
  return status();
};

// 지금 동기화: 마지막 시작 후 5분 동안은 막는다
export const requestKeyMetricsSync = async (): Promise<KeyMetricsStatus> => {
  const runtime = getAmplitudeRuntime();
  await ensureCacheLoaded(runtime.projectCacheKey);
  if (!syncing) {
    const remaining = cooldownRemaining();
    if (remaining > 0) throw new KeyMetricsCooldownError(remaining);
    startSync(runtime.projectCacheKey, todayInTimeZone(runtime.timeZone), true);
  }
  return status();
};

export class KeyMetricsCooldownError extends Error {
  constructor(public readonly retryAfter: number) {
    super(`${Math.ceil(retryAfter / 60)}분 뒤에 다시 동기화할 수 있어요.`);
    this.name = "KeyMetricsCooldownError";
  }
}
