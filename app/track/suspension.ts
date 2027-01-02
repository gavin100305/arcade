import type { KartId } from "../characters/kart";
import type { Vehicle } from "./physics";

// Visual suspension only. Wheel pivots and the collision body stay on the road.
export function suspension(id: KartId) {
  const travel = { diesel: 1.32, copper: 1.12, bolt: 1, ghost: 0.84, inferno: 0.94, carbon: 0.73 }[id];
  let last: number | undefined;
  let rollRate = 0, pitchRate = 0;
  const tilt = { roll: 0, pitch: 0 };
  return (time: number, car: Pick<Vehicle, "roll" | "acceleration">) => {
    const dt = last === undefined ? Infinity : time - last;
    last = time;
    const roll = -car.roll * 0.065 * travel;
    const pitch = -Math.max(-16, Math.min(14, car.acceleration)) * 0.0036 * travel;
    // Reset on a replay seek or after a long period outside the camera.
    if (dt > 0.2 || dt < 0) {
      tilt.roll = roll;
      tilt.pitch = pitch;
      rollRate = pitchRate = 0;
    } else if (dt > 0) {
      const steps = Math.ceil(dt * 120), h = dt / steps;
      const frequency = 19 / travel;
      for (let i = 0; i < steps; i++) {
        rollRate += h * frequency * ((roll - tilt.roll) * frequency - 1.24 * rollRate);
        pitchRate += h * frequency * ((pitch - tilt.pitch) * frequency - 1.24 * pitchRate);
        tilt.roll += rollRate * h;
        tilt.pitch += pitchRate * h;
      }
    }
    return tilt;
  };
}
