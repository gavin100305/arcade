import { MathUtils } from "three";
import { halfWidthAt, length } from "./circuit";

// Periodic noise shared by the tyre simulation and asphalt shader. The
// integer repeat count keeps both sides of the finish line continuous.
export const field = new Uint8Array(64 * 64);
let seed = 85;
for (let i = 0; i < field.length; i++) {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  field[i] = seed >>> 24;
}
export const repeats = () => Math.round(length / 128);
export function standingWater(d: number, lateral: number) {
  const x = (lateral / halfWidthAt(d) + 1) * 8 - 0.5;
  const y = (d / length) * repeats() * 64 - 0.5;
  const a = Math.floor(x),
    b = Math.floor(y);
  const row = (j: number) => {
    const index = (j & 63) * 64;
    return MathUtils.lerp(field[index + (a & 63)], field[index + ((a + 1) & 63)], x - a);
  };
  return MathUtils.smoothstep(MathUtils.lerp(row(b), row(b + 1), y - b) / 255, 0.55, 0.76);
}
