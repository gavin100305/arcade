import { stage, type Setup } from "./stage";
import type { Rally } from "./rally";
let view: ReturnType<typeof stage>;
const size = { width: 1, height: 1, ratio: 1 };
self.onmessage = ({
  data,
}: MessageEvent<
  | { canvas: OffscreenCanvas; setup: Setup }
  | { width: number; height: number; ratio: number; dt: number; state: Rally }
>) => {
  if ("canvas" in data) view = stage(data.canvas, data.setup, undefined, size);
  else {
    size.width = data.width;
    size.height = data.height;
    size.ratio = data.ratio;
    view.draw(0, 0, "Broadcast", data.dt < 0.07, data.dt, data.state);
  }
  self.postMessage(true);
};
