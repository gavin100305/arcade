import * as T from "three";

// One draw call per string, with a warm highlight travelling along the bulbs.
export function bulbs(
  parent: T.Group,
  count: number,
  radius: number,
  position: (i: number) => [number, number, number],
) {
  const lights = new T.InstancedMesh(new T.SphereGeometry(radius, 8, 6), new T.MeshBasicMaterial(), count);
  const brass = new T.Color(0xffb541);
  const lit = new T.Color(0xfffeed);
  const color = new T.Color();
  for (let i = 0; i < count; i++) {
    lights.setMatrixAt(i, new T.Matrix4().makeTranslation(...position(i)));
    lights.setColorAt(i, lit);
  }
  parent.add(lights);
  return {
    frame(time: number) {
      for (let i = 0; i < count; i++) {
        const wave = (1 + Math.cos((i * Math.PI) / 8 - time * 3)) / 2;
        lights.setColorAt(i, color.lerpColors(brass, lit, 0.22 + 0.78 * wave ** 2));
      }
      lights.instanceColor!.needsUpdate = true;
    },
    dispose() {
      lights.dispose();
    },
  };
}
