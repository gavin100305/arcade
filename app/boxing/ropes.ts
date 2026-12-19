import * as T from "three";
export { ringScale as scale, boundary } from "./footwork";
import { ringScale as scale } from "./footwork";

// Keep the post ends fixed. Local X is height on the rotated cylinders,
// local Y runs along the strand and Z points out of the ring.
export function strands(ropes: T.Mesh[]) {
  return ropes.map((rope, row) => {
    const geometry = rope.geometry,
      pos = geometry.attributes.position,
      rest = pos.clone();
    let lastLift = 0;
    return (lift: number, profile?: (along: number) => number) => {
      if (!profile && lastLift === lift) return;
      lastLift = lift;
      for (let j = 0; j < pos.count; j++) {
        const along = -rest.getY(j);
        const bend = 1 - T.MathUtils.smoothstep(Math.abs(along), 0.64, 2.15);
        pos.setXYZ(
          j,
          rest.getX(j) + lift * bend,
          rest.getY(j),
          rest.getZ(j) +
            ((profile?.(along) ?? 0) * (row === 0 ? 0.42 : 1)) / scale,
        );
      }
      pos.needsUpdate = true;
    };
  });
}

import { contactEdge, type Direction } from "./footwork";
export function strandProfile() {
  const offset = new Float32Array(65),
    speed = new Float32Array(65);
  let active = false;
  const read = (at: number) => {
    const x = T.MathUtils.clamp(((at + 3.94) * 64) / 7.88, 0, 64);
    return T.MathUtils.lerp(offset[Math.floor(x)], offset[Math.ceil(x)], x % 1);
  };
  return {
    read,
    step(contacts: { at: number; depth: number }[], dt: number) {
      if (!contacts.length && !active) return false;
      active = false;
      // Each point takes the outer envelope of both bodies, retaining its own
      // momentum on release. Endpoints remain pinned to the posts.
      for (let j = 1; j < 64; j++) {
        const along = (j / 64 - 0.5) * 7.88;
        let load = 0;
        for (const { at, depth } of contacts) {
          const dx = along - at;
          const width = Math.max(0.2, 3.94 - Math.sign(dx) * at);
          load = Math.max(
            load,
            depth * (1 - T.MathUtils.smoothstep(Math.abs(dx), 0, width)),
          );
        }
        for (let n = dt; n > 0; n -= 1 / 120) {
          const h = Math.min(n, 1 / 120);
          speed[j] += ((load - offset[j]) * 310 - speed[j] * 10) * h;
          offset[j] += speed[j] * h;
          if (load && offset[j] < load) {
            offset[j] = load;
            speed[j] = Math.max(0, speed[j]);
          }
        }
        if (!load && Math.abs(speed[j]) + Math.abs(offset[j]) < 0.001)
          offset[j] = speed[j] = 0;
        else active = true;
      }
      return true;
    },
  };
}
export function tension(sides: T.Mesh[][]) {
  const springs = sides.map((ropes) => ({
    lines: strands(ropes),
    profile: strandProfile(),
    straps: ropes[0].parent!.children.filter(
      (child) => Math.abs(child.position.x) === 2.15,
    ),
  }));
  let last = 0;
  return (players: Direction[], time: number) => {
    const dt = Math.min(0.1, Math.max(0, time - last));
    last = time;
    springs.forEach((s, i) => {
      const sign = i < 2 ? 1 : -1;
      const contacts = players
        .map((p) => ({
          at: (sign * (i % 2 ? -p.z : p.x)) / scale,
          depth: sign * (i % 2 ? p.x : p.z) - contactEdge,
        }))
        .filter((p) => p.depth > 0);
      if (!s.profile.step(contacts, dt)) return;
      for (const line of s.lines) line(0, s.profile.read);
      for (const strap of s.straps)
        strap.position.z = 3.95 + s.profile.read(strap.position.x) / scale;
    });
  };
}
