"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Clock } from "lucide-react";

const INACTIVITY_LIMIT_MS = 5 * 60 * 1000; // 5 minutes
const WARNING_WINDOW_MS = 30 * 1000; // show gentle countdown in last 30s
const HEARTBEAT_INTERVAL_MS = 45 * 1000; // refresh server cookie only if user was active

const LAST_ACTIVITY_KEY = "lst_last_activity";
const LOGOUT_EVENT_KEY = "lst_idle_logout_at";

export function InactivityGuard() {
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const loggingOutRef = useRef(false);
  const lastPingAtRef = useRef(0);
  const hasUnreportedActivityRef = useRef(false);

  const readLastActivity = useCallback((): number => {
    try {
      const raw = window.localStorage.getItem(LAST_ACTIVITY_KEY);
      const parsed = raw ? Number.parseInt(raw, 10) : NaN;
      if (Number.isFinite(parsed) && parsed > 0) return parsed;
    } catch {
      // ignore storage errors
    }
    return Date.now();
  }, []);

  const writeLastActivity = useCallback((timestamp: number) => {
    try {
      window.localStorage.setItem(LAST_ACTIVITY_KEY, String(timestamp));
    } catch {
      // ignore storage errors
    }
  }, []);

  const triggerLogout = useCallback(async (broadcast = true) => {
    if (loggingOutRef.current) return;
    loggingOutRef.current = true;

    if (broadcast) {
      try {
        window.localStorage.setItem(LOGOUT_EVENT_KEY, String(Date.now()));
      } catch {
        // ignore storage errors
      }
    }

    try {
      await fetch("/api/auth/logout", { method: "POST", keepalive: true });
    } catch {
      // Even if offline, still clear the UI by redirecting to login
    }

    window.location.replace("/login?reason=idle");
  }, []);

  const pingServerActivity = useCallback(
    async (force = false) => {
      if (loggingOutRef.current) return;
      const now = Date.now();
      if (!force && now - lastPingAtRef.current < HEARTBEAT_INTERVAL_MS) {
        return;
      }
      lastPingAtRef.current = now;
      hasUnreportedActivityRef.current = false;

      try {
        const res = await fetch("/api/auth/activity", {
          method: "POST",
          cache: "no-store",
        });
        if (res.status === 401) {
          await triggerLogout(true);
        }
      } catch {
        // Transient network hiccup — next active heartbeat will retry
        hasUnreportedActivityRef.current = true;
      }
    },
    [triggerLogout]
  );

  const recordActivity = useCallback(() => {
    if (loggingOutRef.current) return;
    const now = Date.now();
    const prev = readLastActivity();
    if (now - prev >= INACTIVITY_LIMIT_MS) {
      void triggerLogout(true);
      return;
    }
    writeLastActivity(now);
    hasUnreportedActivityRef.current = true;
    setSecondsLeft(null);

    if (now - lastPingAtRef.current >= HEARTBEAT_INTERVAL_MS) {
      void pingServerActivity(false);
    }
  }, [readLastActivity, writeLastActivity, triggerLogout, pingServerActivity]);

  const staySignedIn = useCallback(() => {
    const now = Date.now();
    writeLastActivity(now);
    setSecondsLeft(null);
    void pingServerActivity(true);
  }, [writeLastActivity, pingServerActivity]);

  useEffect(() => {
    const now = Date.now();
    const stored = readLastActivity();
    // Fresh mount: if stored timestamp is already older than 5m from an earlier
    // session, let the server ping decide cleanly; otherwise keep active time.
    if (now - stored >= INACTIVITY_LIMIT_MS) {
      writeLastActivity(now);
    }
    lastPingAtRef.current = now;

    // Cross-tab sync: if another tab logs out for inactivity, follow it
    const onStorage = (e: StorageEvent) => {
      if (e.key === LOGOUT_EVENT_KEY && e.newValue) {
        void triggerLogout(false);
      } else if (e.key === LAST_ACTIVITY_KEY && e.newValue) {
        setSecondsLeft(null);
      }
    };

    const events: Array<keyof WindowEventMap> = [
      "pointerdown",
      "keydown",
      "touchstart",
      "scroll",
      "click",
      "mousemove",
    ];

    for (const ev of events) {
      window.addEventListener(ev, recordActivity, { passive: true });
    }
    window.addEventListener("storage", onStorage);

    const checkIdle = () => {
      if (loggingOutRef.current) return;
      const elapsed = Date.now() - readLastActivity();
      const remaining = INACTIVITY_LIMIT_MS - elapsed;

      if (remaining <= 0) {
        void triggerLogout(true);
        return;
      }

      if (remaining <= WARNING_WINDOW_MS) {
        setSecondsLeft(Math.ceil(remaining / 1000));
      } else {
        setSecondsLeft(null);
        // Only send a heartbeat if real user activity happened since last ping
        if (
          hasUnreportedActivityRef.current &&
          Date.now() - lastPingAtRef.current >= HEARTBEAT_INTERVAL_MS
        ) {
          void pingServerActivity(false);
        }
      }
    };

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        checkIdle();
      }
    };

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("focus", checkIdle);
    const intervalId = window.setInterval(checkIdle, 1000);

    return () => {
      for (const ev of events) {
        window.removeEventListener(ev, recordActivity);
      }
      window.removeEventListener("storage", onStorage);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("focus", checkIdle);
      window.clearInterval(intervalId);
    };
  }, [
    readLastActivity,
    writeLastActivity,
    recordActivity,
    triggerLogout,
    pingServerActivity,
  ]);

  if (secondsLeft === null) return null;

  return (
    <div
      role="alert"
      className="animate-pop-in fixed bottom-20 right-4 left-4 z-50 mx-auto max-w-sm rounded-2xl border border-amber-400/40 bg-[#0e0e16]/95 p-4 text-sm text-zinc-100 shadow-2xl shadow-black/90 backdrop-blur-xl sm:left-auto sm:bottom-5 sm:right-5"
    >
      <div className="flex items-start gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500/20 text-amber-300 ring-1 ring-amber-400/35">
          <Clock className="h-4 w-4" />
        </div>
        <div className="flex-1">
          <p className="font-bold text-white">Are you still there?</p>
          <p className="mt-0.5 text-xs text-zinc-400">
            Auto sign-out in{" "}
            <strong className="tabular-nums text-amber-300">
              {secondsLeft}s
            </strong>{" "}
            due to 5 min of inactivity.
          </p>
          <button
            type="button"
            onClick={staySignedIn}
            className="mt-2.5 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-600 px-3.5 py-1.5 text-xs font-bold text-white shadow-md shadow-indigo-500/25 transition hover:shadow-indigo-400/40 active:scale-95"
          >
            Stay signed in
          </button>
        </div>
      </div>
    </div>
  );
}
