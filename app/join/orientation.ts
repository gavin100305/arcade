import { useEffect } from "react";

// Some browsers expose lock only in fullscreen. The controller also has a
// sideways CSS layout so it works in a normal tab and with auto-rotate off.
export function useLandscapeController() {
  useEffect(() => {
    const orientation = screen.orientation as (ScreenOrientation & {
      lock?: (mode: "landscape") => Promise<void>;
    }) | undefined;
    if (!orientation?.lock || !matchMedia("(pointer: coarse) and (max-width: 1000px), (pointer: coarse) and (max-height: 540px)").matches) return;
    const lockLandscape = orientation.lock.bind(orientation);
    const unlock = orientation.unlock.bind(orientation);
    let active = true;
    let locked = false;
    async function lock() {
      try {
        await lockLandscape("landscape");
        if (active) locked = true;
        else unlock();
      } catch { /* Keep the in-page landscape layout. */ }
    }
    void lock();
    return () => {
      active = false;
      if (locked) unlock();
    };
  }, []);
}
