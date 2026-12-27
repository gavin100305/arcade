import { useEffect, useRef, useState } from "react";

// Sticky scenes have one timeline. Buttons can jump to a beat, including
// when the page is in its shorter, non-sticky reduced-motion layout.
export function useChapter(count: number) {
  const ref = useRef<HTMLElement>(null);
  const [index, setIndex] = useState(0);
  useEffect(() => {
    const section = ref.current!;
    let frame = 0;
    function measure() {
      frame = 0;
      const { top, height } = section.getBoundingClientRect();
      const travel = height - section.firstElementChild!.clientHeight;
      if (travel < 2 || top > innerHeight || top < -height) return;
      const p = Math.max(0, Math.min(1, -top / travel));
      section.style.setProperty("--progress", String(p));
      section.style.setProperty("--arrival", String(Math.max(0, Math.min(1, top / innerHeight))));
      setIndex(Math.min(count - 1, Math.floor(p * count)));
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
    const section = ref.current!;
    const { top, height } = section.getBoundingClientRect();
    const travel = height - section.firstElementChild!.clientHeight;
    if (travel >= 2) {
      window.scrollTo({ top: scrollY + top + travel * (next + .5) / count, behavior: "instant" });
    }
    setIndex(next);
  }
  return { ref, index, select };
}
