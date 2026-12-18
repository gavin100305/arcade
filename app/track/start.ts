// Metres from the line and lateral offset, shared by paint and physics.
export const slots = [
  { d: -34, x: -2.2 },
  { d: -24, x: -6.6 },
  { d: -29, x: 2.2 },
  { d: -19, x: 6.6 },
];
const interval = 0.42;
export function launch() {
  let elapsed = 0;
  return {
    get stage() {
      return Math.min(6, Math.floor(elapsed / interval) + Number(elapsed > 0));
    },
    advance(dt: number, gas: boolean) {
      if (!gas && !elapsed) return 0;
      const wait = Math.max(0, 5 * interval - elapsed);
      elapsed += dt;
      return Math.max(0, dt - wait);
    },
  };
}
