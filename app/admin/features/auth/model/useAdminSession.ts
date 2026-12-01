import { useEffect, useState } from "react";
import { authenticatedFetch, SESSION_REJECTED_EVENT } from "../../../shared/api/authenticated-fetch";
import { AUTH_CHANNEL, loginDestination } from "./auth-navigation";

// Spring 세션은 24시간 유휴 만료다. 주기 조회는 세션을 계속 연장하므로 하지 않고, 탭 복귀 때만 확인한다.
export function useAdminSession() {
  const [blocked, setBlocked] = useState(false);
  useEffect(() => {
    let leaving = false;
    let checking = false;
    const controller = new AbortController();
    const leave = (status = 401, signedOut = false) => {
      if (leaving) return;
      leaving = true;
      setBlocked(true);
      window.location.replace(signedOut ? "/login" : loginDestination(status));
    };
    const rejected = (event: Event) => leave((event as CustomEvent<number>).detail);
    const check = async () => {
      if (checking || leaving || document.visibilityState === "hidden") return;
      checking = true;
      try {
        const response = await authenticatedFetch("/admin/auth/me", { cache: "no-store", signal: AbortSignal.any([controller.signal, AbortSignal.timeout(10_000)]) });
        // 로그인은 유지되지만 ADMIN 권한이 회수된 경우 /admin/auth/me 는 200 admin:false 다.
        if (response.ok && (await response.json())?.data?.admin !== true) leave(403);
      } catch { /* The next authenticated request also verifies access; offline is not permission denial. */ }
      finally { checking = false; }
    };
    const channel = typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel(AUTH_CHANNEL);
    if (channel) channel.onmessage = (event) => { if (event.data === "sign-out") leave(401, true); };
    window.addEventListener(SESSION_REJECTED_EVENT, rejected);
    window.addEventListener("focus", check);
    document.addEventListener("visibilitychange", check);
    // Back/forward cache must never restore an authenticated screen without checking the session.
    window.addEventListener("pageshow", check);
    return () => {
      controller.abort();
      channel?.close();
      window.removeEventListener(SESSION_REJECTED_EVENT, rejected);
      window.removeEventListener("focus", check);
      window.removeEventListener("pageshow", check);
      document.removeEventListener("visibilitychange", check);
    };
  }, []);
  return blocked;
}
