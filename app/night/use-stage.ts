import { useEffect, useRef } from "react";

type Load = () => Promise<{ create: (canvas: HTMLCanvasElement) => () => void }>;

export function useStage(load: Load) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const node = canvas.current!;
    let stopped = false;
    let cleanup: (() => void) | undefined;
    const observer = new IntersectionObserver(entries => {
      const entry = entries[entries.length - 1];
      if (!entry.isIntersecting) return;
      observer.disconnect();
      void load().then(module => {
        if (!stopped) cleanup = module.create(node);
      }).catch(() => { node.dataset.unavailable = "true"; });
    }, { rootMargin: "360px" });
    observer.observe(node);
    return () => {
      stopped = true;
      observer.disconnect();
      cleanup?.();
    };
  }, [load]);
  return canvas;
}
