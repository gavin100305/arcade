import * as T from "three";
export const scale = 1.16,
  boundary = 3.95 * scale;

// Keep the post ends fixed. Local X is height on the rotated cylinders,
// local Y runs along the strand and Z points out of the ring.
export function strands(ropes: T.Mesh[]) {
  return ropes.map((rope, row) => {
    const geometry = rope.geometry,
      pos = geometry.attributes.position,
      rest = pos.clone();
    let lastLift = 0,
      lastLoad = 0,
      lastAt = 0;
    return (lift: number, load = 0, at = 0) => {
      if (lastLift === lift && lastLoad === load && (!load || lastAt === at))
        return;
      lastLift = lift;
      lastLoad = load;
      lastAt = at;
      for (let j = 0; j < pos.count; j++) {
        const along = -rest.getY(j);
        const bend = 1 - T.MathUtils.smoothstep(Math.abs(along), 0.64, 2.15);
        const stretch =
          1 -
          T.MathUtils.smoothstep(
            Math.abs(along - at),
            0,
            Math.max(0.2, 3.94 - Math.sign(along - at) * at),
          );
        pos.setXYZ(
          j,
          rest.getX(j) + lift * bend,
          rest.getY(j),
          rest.getZ(j) + (load * stretch * (row === 0 ? 0.42 : 1)) / scale,
        );
      }
      pos.needsUpdate = true;
    };
  });
}
