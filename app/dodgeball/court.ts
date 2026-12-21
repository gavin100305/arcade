import { PerspectiveCamera, Vector3 } from "three";

export const lengths = [18, 20, 22] as const;
export type Length = (typeof lengths)[number];
export const depth = 10;
export const runoff = 2;
export const ballRadius = 0.23;
export const formations = ["Rush", "Corners", "Crossfire"] as const;
export type Formation = (typeof formations)[number];

export function marks(length: Length, formation: Formation) {
  const corner = formation === "Corners";
  const close = formation === "Crossfire";
  const x = corner ? length / 2 - 0.56 : close ? 1.2 : length / 2 - 2.7;
  const z = corner ? depth / 2 - 0.56 : close ? 1.25 : 2.52;
  return [-1, 1].flatMap((side) =>
    [-1, 1].map((row) => new Vector3(side * (x - (row === -1 && !corner && !close ? 1.25 : 0)), 0, row * z)),
  );
}

// Fit the near boundary horizontally and the far players' headroom
// vertically. The lens stays long to limit size differences between lanes.
export function gameCamera(camera: PerspectiveCamera, length: Length, aspect: number) {
  const pitch = Math.PI * 0.285;
  const sin = Math.sin(pitch),
    cos = Math.cos(pitch);
  const tangent = Math.tan((12 * Math.PI) / 180);
  const half = depth / 2;
  const distance = Math.max(
    (length / 2 + 1.44) / (aspect * tangent) + (half + 0.45) * cos,
    ((half + 1.55) * sin) / (0.81 * tangent) + (half + 1.55) * cos,
    (half * sin + 2.85 * cos) / (0.77 * tangent) - half * cos + 2.85 * sin,
  );
  camera.fov = 24;
  camera.aspect = aspect;
  camera.position.set(0, distance * sin, distance * cos);
  camera.lookAt(0, 0, 0);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}
