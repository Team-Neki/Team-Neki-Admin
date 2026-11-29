import { useEffect, useRef, useState } from "react";
import { broadcastSignOut } from "./auth-navigation";

export function useSignOut() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const pending = useRef(false);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);

  const run = async () => {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError(undefined);
    const abort = new AbortController();
    controller.current = abort;
    try {
      const response = await fetch("/admin/auth/logout", { method: "POST", signal: AbortSignal.any([abort.signal, AbortSignal.timeout(15_000)]) });
      // 401 은 이미 세션이 없다는 뜻이라 로그아웃이 끝난 것으로 본다.
      if (!response.ok && response.status !== 401) throw new Error("sign_out_failed");
      broadcastSignOut();
      window.location.replace("/login");
    } catch {
      if (!abort.signal.aborted) setError("로그아웃하지 못했습니다. 다시 시도해 주세요.");
    } finally {
      pending.current = false;
      if (!abort.signal.aborted) setBusy(false);
    }
  };
  return { run, busy, error };
}
