import { useEffect } from "react";

// A screen lock belongs to a visible game, never to the whole website.
// Browsers release it when a tab or installed app goes into the background.
export function useScreenAwake(enabled = true) {
  useEffect(() => {
    if (!enabled || !navigator.wakeLock) return;
    let lock: WakeLockSentinel | undefined;
    let generation = 0;
    async function refresh() {
      const request = ++generation;
      if (document.hidden) {
        void lock?.release();
        lock = undefined;
        return;
      }
      if (lock && !lock.released) return;
      try {
        const next = await navigator.wakeLock.request("screen");
        if (request !== generation) void next.release();
        else lock = next;
      } catch {
        // Battery saver and insecure LAN origins can deny wake locks.
      }
    }
    void refresh();
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("pageshow", refresh);
    return () => {
      generation++;
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("pageshow", refresh);
      void lock?.release();
    };
  }, [enabled]);
}
