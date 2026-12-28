import { onTV } from "../tv/graphics";
import { PerspectiveCamera, Vector3 } from "three";
import { stage, type Setup } from "./stage";
import { gameCamera } from "./court";
import { labels, drawLabels } from "./tags";
import type { Rally } from "./rally";
export function display(root: HTMLDivElement, overlay: HTMLCanvasElement, ids?: Setup["ids"]) {
  const setup: Setup = {
    tv: onTV(),
    reduced: matchMedia("(prefers-reduced-motion: reduce)").matches,
    ids,
    length: 20,
    classic: false,
    formation: "Rush",
  };
  const camera = new PerspectiveCamera();
  let worker: Worker | undefined,
    view: ReturnType<typeof stage> | undefined,
    busy = true;
  const fresh = () => {
    const c = document.createElement("canvas");
    root.replaceChildren(c);
    return c;
  };
  let last = "",
    delay = 0;
  function fallback() {
    last = "";
    worker?.terminate();
    worker = undefined;
    clearTimeout(timeout);
    busy = false;
    view = stage(fresh(), setup, overlay);
  }
  const timeout = window.setTimeout(fallback, 12000);
  try {
    const canvas = fresh().transferControlToOffscreen();
    worker = new Worker(new URL("./court.worker.ts", import.meta.url));
    worker.onmessage = () => {
      clearTimeout(timeout);
      busy = false;
    };
    worker.onerror = fallback;
    worker.postMessage({ canvas, setup }, [canvas]);
  } catch {
    fallback();
  }

  return {
    draw(state: Rally, dt: number) {
      if (busy) return;
      const width = overlay.clientWidth,
        height = overlay.clientHeight;
      const key = [
        width,
        height,
        state.serial,
        state.phase,
        (state.phase === "intro" || state.phase === "finished") && !setup.reduced
          ? state.age
          : setup.reduced && state.phase === "intro"
            ? Math.floor(state.age / 60)
            : 0,
        ...state.players.flatMap((p) => [p.x, p.z, p.yaw, p.action, p.left, p.power, p.jump, p.out]),
        ...state.balls.flatMap((b) => [b.x, b.y, b.z]),
      ].join();
      if (key === last || !width || !height) return;
      last = key;
      // Avoid long GPU queues on devices falling below 20 fps.
      delay = delay * 0.9 + Math.min(dt, 0.2) * 0.1;
      if (worker) {
        busy = true;
        worker.postMessage({ width, height, ratio: devicePixelRatio, dt: delay, state });
        overlay.style.visibility = state.phase === "intro" || state.phase === "finished" ? "hidden" : "visible";
        if (state.phase === "intro" || state.phase === "finished") return;
        gameCamera(camera, 20, width / height);
        const feet = state.players.map(
          (p) => new Vector3(p.out ? (p.i < 2 ? -1 : 1) * (6.55 + (p.i % 2)) : p.x, 0, p.out ? -8 : p.z),
        );
        drawLabels(
          overlay,
          labels(
            camera,
            width,
            height,
            feet,
            state.balls.map((b) => new Vector3(b.x, b.y, b.z)),
          ),
        );
      } else view?.draw(0, 0, "Broadcast", delay < 0.07, dt, state);
    },
    dispose() {
      clearTimeout(timeout);
      worker?.terminate();
      view?.dispose();
    },
  };
}
