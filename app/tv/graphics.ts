// CSS, text and scoreboards remain at native resolution. Only limit the 3D canvas.
export const tvPixels = 1280 * 720;
export function onTV() {
  return typeof document !== "undefined" && document.documentElement.hasAttribute("data-arcade-tv");
}
