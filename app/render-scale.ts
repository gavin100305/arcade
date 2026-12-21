// Only the 3D buffer scales. The HUD and controls stay at display resolution.
// Sample sustained frame time, excluding pauses and the first shader compile.
export function renderScale() {
  let quality = 1, elapsed = 0, count = 0, fast = 0;
  return {
    ratio(width: number, height: number, deviceRatio: number, pixels: number) {
      return Math.min(deviceRatio, Math.sqrt(pixels / Math.max(1, width * height))) * quality;
    },
    sample(seconds: number) {
      if (seconds <= 0 || seconds > 0.15) return false;
      elapsed += seconds;
      count++;
      if (elapsed < 0.8) return false;
      const fps = count / elapsed;
      elapsed = count = 0;
      const previous = quality;
      fast = fps >= 55 ? fast + 1 : 0;
      if (fps < 46) quality = Math.max(0.68, quality - 0.12);
      else if (fast >= 5) {
        quality = Math.min(1, quality + 0.08);
        fast = 0;
      }
      return previous !== quality;
    },
  };
}
