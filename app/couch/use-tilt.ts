import { useCallback, useEffect, useRef, useState } from "react";
import { roll, steering, type Sensitivity } from "./steering";

type MotionAPI = typeof DeviceOrientationEvent & { requestPermission?: () => Promise<string> };
const preference = "arcade.steering.v1";
type Phase = "arrows" | "calibrating" | "tilt";

export function useTilt(send: (value: number | null) => void) {
  const [phase, setPhase] = useState<Phase>("arrows");
  const [notice, setNotice] = useState("");
  const [saved] = useState(() => {
    try {
      return JSON.parse(sessionStorage.getItem(preference) ?? "null");
    } catch {
      return null;
    }
  });
  const [response, setResponse] = useState<Sensitivity>(() =>
    ["Normal", "Smooth", "Quick"].includes(saved?.response) ? saved.response : "Normal",
  );
  const sensitivity = useRef(response);
  const stop = useRef<() => void>(() => {});
  const attempt = useRef(0);
  const remember = useCallback((tilt: boolean) => {
    try {
      sessionStorage.setItem(preference, JSON.stringify({ tilt, response: sensitivity.current }));
    } catch {}
  }, []);
  const arrows = useCallback(
    (message = "") => {
      attempt.current++;
      stop.current();
      send(null);
      setPhase("arrows");
      setNotice(message);
      remember(false);
    },
    [send, remember],
  );

  const start = useCallback(
    async (gesture = true) => {
      const ticket = ++attempt.current;
      stop.current();
      send(null);
      if (!window.isSecureContext) return arrows("Tilt needs HTTPS. Arrows are ready.");
      const api = window.DeviceOrientationEvent as MotionAPI | undefined;
      if (!api) return arrows("No motion sensor found. Using arrows.");
      setPhase("calibrating");
      setNotice("Hold the phone sideways and steady.");
      try {
        if (api.requestPermission) {
          // Restoring a granted session can receive readings without a new prompt.
          if (gesture && (await api.requestPermission()) !== "granted") {
            if (ticket === attempt.current) arrows("Motion access denied. Using arrows.");
            return;
          }
        }
      } catch {
        if (ticket === attempt.current) arrows("Motion access unavailable. Using arrows.");
        return;
      }
      if (ticket !== attempt.current) return;
      let neutral: number | null = null,
        filtered = 0,
        last = 0,
        first = 0,
        total = 0,
        count = 0;
      let timer: number,
        raf = 0,
        pending = 0;
      let calibration: number;
      const watchdog = (delay: number) => {
        clearTimeout(timer);
        timer = window.setTimeout(() => {
          if (!document.hidden)
            arrows(
              neutral === null
                ? "Hold your phone more upright and tap Tilt again."
                : "Sensor stopped. Using arrows.",
            );
        }, delay);
      };
      const center = () => {
        neutral = null;
        filtered = 0;
        pending = 0;
        first = 0;
        count = 0;
        clearTimeout(calibration);
        total = 0;
        last = 0;
        cancelAnimationFrame(raf);
        raf = 0;
        send(null);
        setPhase("calibrating");
        setNotice("Hold the phone sideways and steady.");
        watchdog(2800);
      };
      const visibility = () => {
        if (document.hidden) {
          clearTimeout(timer);
          cancelAnimationFrame(raf);
          raf = 0;
          send(null);
        } else center();
      };
      const read = (e: DeviceOrientationEvent) => {
        if (document.hidden) return;
        const angle = roll(e.beta, e.gamma);
        if (angle === null) return;
        const now = performance.now();
        if (neutral === null) {
          if (!count) {
            first = now;
            calibration = window.setTimeout(() => {
              if (neutral === null && count && !document.hidden) {
                neutral = total / count;
                setPhase("tilt");
                setNotice("");
                remember(true);
                send(0);
                watchdog(2500);
              }
            }, 200);
          }
          // Unwrap the ±180° seam while averaging the neutral pose.
          const mean = count ? total / count : angle;
          total += mean + ((angle - mean + 540) % 360) - 180;
          count++;
          if (now - first < 180) return;
          neutral = total / count;
          setPhase("tilt");
          setNotice("");
          remember(true);
        }
        watchdog(2500);
        const target = steering(angle, neutral, sensitivity.current);
        const alpha = 1 - Math.exp(-Math.min(100, now - last) / 38);
        filtered += alpha * (target - filtered);
        last = now;
        const next = Math.round(filtered * 100) / 100;
        if (next === pending) return;
        pending = next;
        if (!raf)
          raf = requestAnimationFrame(() => {
            raf = 0;
            send(pending);
          });
      };
      window.addEventListener("deviceorientation", read);
      window.addEventListener("orientationchange", center);
      screen.orientation?.addEventListener?.("change", center);
      document.addEventListener("visibilitychange", visibility);
      stop.current = () => {
        cancelAnimationFrame(raf);
        clearTimeout(timer);
        clearTimeout(calibration);
        window.removeEventListener("deviceorientation", read);
        window.removeEventListener("orientationchange", center);
        screen.orientation?.removeEventListener?.("change", center);
        document.removeEventListener("visibilitychange", visibility);
      };
      center();
    },
    [send, arrows, remember],
  );
  const cancel = useCallback(() => {
    attempt.current++;
    stop.current();
  }, []);
  useEffect(() => {
    const id = window.setTimeout(() => {
      if (saved?.tilt) void start(false);
    }, 0);
    return () => {
      clearTimeout(id);
      cancel();
    };
  }, [start, saved, cancel]);
  useEffect(() => {
    if (!notice || phase !== "arrows") return;
    const id = setTimeout(() => setNotice(""), 4100);
    return () => clearTimeout(id);
  }, [notice, phase]);
  return {
    phase,
    notice,
    start,
    arrows,
    response,
    adjust(next: Sensitivity) {
      sensitivity.current = next;
      setResponse(next);
      remember(phase === "tilt");
    },
  };
}
