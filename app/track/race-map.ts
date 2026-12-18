import { length, samples } from "./circuit";
import type { Vehicle } from "./physics";

export const racers = [
  { name: "You", color: "#ffdf27" },
  { name: "Inferno", color: "#ff4336" },
  { name: "Ghost", color: "#fffdf3" },
  { name: "Carbon", color: "#242630" },
] as const;

// Keep the line endpoints on the circuit. Spread labels when karts are
// side-by-side, crossing bridges, or stacked at the starting line.
export function positions(cars: readonly Pick<Vehicle, "d">[]) {
  const pins = cars.map((car, i) => {
    const d = ((car.d % length) + length) % length;
    const p = samples[Math.floor((d / length) * samples.length)].point;
    const rank = 1 + cars.filter((other, j) => other.d > car.d || (other.d === car.d && j < i)).length;
    return { x: p.x, y: p.z, anchorX: p.x, anchorY: p.z, rank };
  });
  pins.forEach((pin, i) => {
    const nearest = Math.min(
      ...pins.filter((p) => p !== pin).map((p) => Math.hypot(p.anchorX - pin.anchorX, p.anchorY - pin.anchorY)),
    );
    const shift = 48 * Math.max(0, 1 - nearest / 110);
    pin.x += i === 0 || i === 2 ? -shift : shift;
    pin.y += i < 2 ? -shift : shift;
  });
  for (let pass = 0; pass < 10; pass++) {
    for (let i = 0; i < pins.length; i++)
      for (let j = i + 1; j < pins.length; j++) {
        const a = pins[i],
          b = pins[j],
          dx = b.x - a.x,
          dy = b.y - a.y;
        const distance = Math.hypot(dx, dy);
        if (distance >= 81) continue;
        const angle = distance > 0.01 ? Math.atan2(dy, dx) : j * 2.4;
        const shift = (81 - distance) / 2;
        a.x -= Math.cos(angle) * shift;
        a.y -= Math.sin(angle) * shift;
        b.x += Math.cos(angle) * shift;
        b.y += Math.sin(angle) * shift;
      }
  }
  return pins;
}
