import { useEffect } from "react";

/**
 * Keep the screen on while the app is open: reading slowly must not make it
 * go dark. The system drops the lock whenever the app leaves the screen, so
 * it is asked for again on return. Phones without it just work as usual.
 */
export function useWakeLock(): void {
  useEffect(() => {
    let lock: WakeLockSentinel | undefined;
    let mounted = true;

    async function keepOn() {
      if (document.visibilityState !== "visible" || !("wakeLock" in navigator)) return;
      try {
        const acquired = await navigator.wakeLock.request("screen");
        if (mounted) lock = acquired;
        else void acquired.release();
      } catch {
        // Refused, for example in battery saving mode.
      }
    }

    void keepOn();
    document.addEventListener("visibilitychange", keepOn);
    return () => {
      mounted = false;
      document.removeEventListener("visibilitychange", keepOn);
      void lock?.release();
    };
  }, []);
}
