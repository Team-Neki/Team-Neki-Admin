import "server-only";

import type { KeyMetricsSnapshot, KeyMetricsStatus } from "../../../admin/types";
import { AmplitudeApiError, getAmplitudeRuntime } from "../amplitude-client";
import { todayInTimeZone } from "../amplitude-dates";
import { readAmplitudeRangeCache, writeAmplitudeRangeCache } from "../amplitude-file-cache";
import { loadKeyMetrics } from "./key-metrics-loader";

// 한 번 받는 데 Amplitude 요청이 90개쯤이라 몇 분 걸린다. 화면을 붙잡지 않고 서버가 뒤에서 받고, 화면은 상태를 다시 묻는다.
const COOLDOWN_MS = 5 * 60_000;
const DAILY_REFRESH_HOUR = 7;
const DEFAULT_CHECK_MS = 10 * 60_000;

type State = {
  snapshot: KeyMetricsSnapshot | null;
  cacheLoaded: boolean;
  syncing: Promise<void> | null;
  lastStartedAt: number;
  lastError: string | null;
  timer: NodeJS.Timeout | null;
};
// 예약 확인(instrumentation)과 API 라우트는 따로 번들되어 모듈 변수를 나눠 쓰지 못한다. globalThis에 두어야 같은 값을 본다.
const shared = globalThis as typeof globalThis & { __nekiKeyMetrics?: State };
const state = (shared.__nekiKeyMetrics ??= {
  snapshot: null, cacheLoaded: false, syncing: null, lastStartedAt: 0, lastError: null, timer: null,
});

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

const cooldownRemaining = () => Math.max(0, Math.ceil((state.lastStartedAt + COOLDOWN_MS - Date.now()) / 1000));

const status = (): KeyMetricsStatus => ({
  data: state.snapshot,
  syncing: state.syncing !== null,
  lastError: state.lastError,
  cooldownRemaining: state.syncing ? 0 : cooldownRemaining(),
});

const ensureCacheLoaded = async (projectCacheKey: string) => {
  if (state.cacheLoaded) return;
  state.cacheLoaded = true;
  state.snapshot = await readAmplitudeRangeCache("key-metrics", cacheKey(projectCacheKey), isSnapshot, false);
};

const startSync = (projectCacheKey: string, today: string, force: boolean) => {
  state.lastStartedAt = Date.now();
  state.lastError = null;
  state.syncing = loadKeyMetrics({ today, force })
    .then(async (data) => {
      state.snapshot = data;
      await writeAmplitudeRangeCache("key-metrics", cacheKey(projectCacheKey), data, true, 0);
    })
    .catch((error: unknown) => {
      state.lastError = error instanceof AmplitudeApiError ? error.message : "Amplitude 지표를 받아오지 못했습니다.";
    })
    .finally(() => {
      state.syncing = null;
    });
};

// 조회: 저장된 값을 돌려주고, 아직 없거나 오늘 아침 갱신 전이면 뒤에서 받기 시작한다
export const getKeyMetricsStatus = async (): Promise<KeyMetricsStatus> => {
  const runtime = getAmplitudeRuntime();
  await ensureCacheLoaded(runtime.projectCacheKey);
  const today = todayInTimeZone(runtime.timeZone);
  const stale = !state.snapshot || (state.snapshot.today < today && hourIn(runtime.timeZone) >= DAILY_REFRESH_HOUR);
  if (stale && !state.syncing && cooldownRemaining() === 0) startSync(runtime.projectCacheKey, today, false);
  return status();
};

// 아무도 화면을 열지 않아도 매일 아침 받도록 서버가 주기적으로 같은 조건을 확인한다. 실패하면 다음 확인 때 다시 시도한다.
export const startKeyMetricsSchedule = () => {
  if (state.timer) return;
  const interval = Number(process.env.KEY_METRICS_CHECK_MS) || DEFAULT_CHECK_MS;
  // Amplitude 키가 없는 환경에서는 조회가 오류를 던지므로 조용히 넘긴다
  state.timer = setInterval(() => void getKeyMetricsStatus().catch(() => undefined), interval);
  state.timer.unref();
};

// 지금 동기화: 마지막 시작 후 5분 동안은 막는다
export const requestKeyMetricsSync = async (): Promise<KeyMetricsStatus> => {
  const runtime = getAmplitudeRuntime();
  await ensureCacheLoaded(runtime.projectCacheKey);
  if (!state.syncing) {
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
