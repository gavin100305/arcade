import type { boutView } from "./bout-view";
import type { DisplayMessage } from "./display.worker";
import type { Boxer } from "./walkout";
type View = ReturnType<typeof boutView>;
type Frame = Parameters<View["render"]>;
type Display = Omit<View, "render"> & { render: (...args: [...Frame, contact?: boolean]) => void };

// Render away from controller and relay events. Only one scene can be in
// flight, so a slow GPU never builds a queue of obsolete fighter positions.
function threaded(
  canvas: HTMLCanvasElement,
  ids: Boxer[],
  signal: AbortSignal,
  recover: () => void,
): Promise<Display> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL("./display.worker.ts", import.meta.url));
    let yaw = 0,
      busy = false;
    let impact: Frame | undefined;
    function draw(frame: Frame) {
      busy = true;
      worker.postMessage({ frame } satisfies DisplayMessage);
    }
    const timeout = window.setTimeout(stop, 12000);
    function stop() {
      clearTimeout(timeout);
      worker.terminate();
      signal.removeEventListener("abort", stop);
      reject(Error("Worker unavailable"));
    }
    signal.addEventListener("abort", stop, { once: true });
    worker.onerror = stop;
    worker.onmessage = ({ data }: MessageEvent<number>) => {
      clearTimeout(timeout);
      yaw = data;
      busy = false;
      worker.onerror = () => {
        stop();
        recover();
      };
      worker.onmessage = ({ data }: MessageEvent<number>) => {
        yaw = data;
        busy = false;
        if (impact) {
          const frame = impact;
          impact = undefined;
          draw(frame);
        }
      };
      resolve({
        get yaw() {
          return yaw;
        },
        render(state, time, replay, crowd, contact = false) {
          const frame: Frame = [state, time, replay, crowd];
          if (!busy) draw(frame);
          // Keep one contact pose across a busy draw. The simulation mutates
          // its match in place, so snapshot the pose at the actual hit.
          else if (contact) impact = structuredClone(frame);
        },
        resize(width = canvas.clientWidth, height = canvas.clientHeight) {
          worker.postMessage({ width, height } satisfies DisplayMessage);
        },
        dispose: stop,
      });
    };
    try {
      const surface = canvas.transferControlToOffscreen();
      worker.postMessage(
        {
          canvas: surface,
          ids,
          ratio: devicePixelRatio,
        } satisfies DisplayMessage,
        [surface],
      );
    } catch {
      stop();
    }
  });
}

export async function display(
  root: HTMLDivElement | null,
  ids: Boxer[],
  signal: AbortSignal,
  onError: () => void,
) {
  if (!root || signal.aborted) return;
  let canvas = document.createElement("canvas");
  let view: Display | undefined;
  if (
    typeof Worker !== "undefined" &&
    typeof OffscreenCanvas !== "undefined" &&
    "transferControlToOffscreen" in canvas
  ) {
    try {
      view = await threaded(canvas, ids, signal, () => {
        void fallback().catch(onError);
      });
    } catch {
      // Transferred canvases cannot be reused by the main-thread fallback.
      canvas = document.createElement("canvas");
    }
  }
  if (!view) {
    if (signal.aborted) return;
    const { boutView } = await import("./bout-view");
    if (signal.aborted) return;
    view = boutView(canvas, ids, devicePixelRatio);
  }
  if (signal.aborted) {
    view.dispose();
    return;
  }
  root.replaceChildren(canvas);
  let active = view;
  async function fallback() {
    const { boutView } = await import("./bout-view");
    if (signal.aborted || !root) return;
    canvas = document.createElement("canvas");
    active = boutView(canvas, ids, devicePixelRatio);
    root.replaceChildren(canvas);
    resize();
  }
  const resize = () =>
    active.resize(
      Math.max(1, root.clientWidth),
      Math.max(1, root.clientHeight),
    );
  const observer = new ResizeObserver(resize);
  observer.observe(root);
  resize();
  return {
    get yaw() {
      return active.yaw;
    },
    render: (...args: Parameters<Display["render"]>) => active.render(...args),
    dispose() {
      observer.disconnect();
      active.dispose();
      canvas.remove();
    },
  };
}
