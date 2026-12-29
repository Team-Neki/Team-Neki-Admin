import { useCallback, useEffect, useRef, useState } from "react";
import type { KeyMetricsStatus } from "../../../types";
import { fetchKeyMetrics, KeyMetricsRequestError, startKeyMetricsSync } from "../api/key-metrics-api";

const POLL_MS = 5_000;

// 서버가 뒤에서 받는 동안(syncing)은 5초마다 상태를 다시 묻는다
export function useKeyMetrics() {
  const [status, setStatus] = useState<KeyMetricsStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cooldownUntil, setCooldownUntil] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const alive = useRef(true);

  const apply = useCallback((next: KeyMetricsStatus) => {
    if (!alive.current) return;
    setStatus(next);
    setError(null);
    setCooldownUntil(Date.now() + next.cooldownRemaining * 1000);
  }, []);

  const load = useCallback(async (signal?: AbortSignal) => {
    try {
      apply(await fetchKeyMetrics(signal));
    } catch (caught) {
      if (signal?.aborted || !alive.current) return;
      setError(caught instanceof Error ? caught.message : "핵심 지표를 불러오지 못했습니다.");
    }
  }, [apply]);

  useEffect(() => {
    alive.current = true;
    const controller = new AbortController();
    void load(controller.signal);
    return () => { alive.current = false; controller.abort(); };
  }, [load]);

  // 켜 둔 채 날이 바뀐 화면으로 돌아오면 최신 값을 다시 읽는다
  useEffect(() => {
    const onVisible = () => { if (document.visibilityState === "visible") void load(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [load]);

  const syncing = status?.syncing ?? false;
  useEffect(() => {
    if (!syncing) return;
    const timer = window.setInterval(() => void load(), POLL_MS);
    return () => window.clearInterval(timer);
  }, [syncing, load]);

  useEffect(() => {
    if (cooldownUntil <= Date.now()) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [cooldownUntil]);

  const sync = useCallback(async () => {
    try {
      apply(await startKeyMetricsSync());
    } catch (caught) {
      if (caught instanceof KeyMetricsRequestError && caught.retryAfter) setCooldownUntil(Date.now() + caught.retryAfter * 1000);
      setError(caught instanceof Error ? caught.message : "동기화를 시작하지 못했습니다.");
    }
  }, [apply]);

  return {
    data: status?.data ?? null,
    syncing,
    loading: !status && !error,
    error: error ?? status?.lastError ?? null,
    cooldownRemaining: Math.max(0, Math.ceil((cooldownUntil - now) / 1000)),
    sync,
  };
}
