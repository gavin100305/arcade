import { boutView } from "./bout-view";
import type { Boxer } from "./walkout";

type View = ReturnType<typeof boutView>;
export type DisplayMessage =
  | { canvas: OffscreenCanvas; ids: Boxer[]; ratio: number; tv: boolean }
  | { width: number; height: number }
  | { frame: Parameters<View["render"]> };

let view: View;
self.onmessage = ({ data }: MessageEvent<DisplayMessage>) => {
  if ("canvas" in data) {
    view = boutView(data.canvas, data.ids, data.ratio, data.tv);
  } else if ("width" in data) {
    view.resize(data.width, data.height);
    return;
  } else {
    view.render(...data.frame);
  }
  self.postMessage(view.yaw);
};
