import { useEffect, useRef, useState } from "react";

// Sticky scenes have one timeline. Buttons can jump to a beat, including
// when the page is in its shorter, non-sticky reduced-motion layout.
export function useChapter(count: number) {
  const ref = useRef<HTMLElement>(null);
  const manual = useRef(false);
  const [index, setIndex] = useState(0);
  useEffect(() => {
    const section = ref.current!;
    let frame = 0;
    function measure() {
      frame = 0;
      const { top, height } = section.getBoundingClientRect();
      const travel = height - section.firstElementChild!.clientHeight;
      if (top > innerHeight || top < -height) {
        manual.current = false;
        return;
      }
      if (travel < 2) return;
      const offset = (innerHeight - section.firstElementChild!.clientHeight) / 2;
      const p = Math.max(0, Math.min(1, (offset-top) / travel));
      section.style.setProperty("--progress", String(p));
      section.style.setProperty("--arrival", String(Math.max(0, Math.min(1, (top-offset) / innerHeight))));
      if (!manual.current) setIndex(Math.min(count - 1, Math.floor(p * count)));
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(measure);
    }
    const resize = new ResizeObserver(schedule);
    resize.observe(section);
    window.addEventListener("scroll", schedule, { passive: true });
    measure();
    return () => {
      resize.disconnect();
      window.removeEventListener("scroll", schedule);
      cancelAnimationFrame(frame);
    };
  }, [count]);

  function select(next: number) {
    // Let people use the controls without moving the page under their
    // pointer. Resume automatic cycling on the next visit to this scene.
    manual.current = true;
    setIndex(next);
  }
  return { ref, index, select };
}
