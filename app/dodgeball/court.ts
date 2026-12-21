import { PerspectiveCamera, Vector3 } from "three";

export const lengths = [18, 20, 22] as const;
export type Length = (typeof lengths)[number];
export const depth = 10;
export const runoff = 2;
export const ballRadius = 0.23;
export const formations = ["Rush", "Corners", "Crossfire", "Contrast"] as const;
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

// Frame the near pair throughout the lift. Interpolating focal length
// independently of camera distance would cause an unwanted dolly zoom.
export function craneCamera(
  camera: PerspectiveCamera,
  end: PerspectiveCamera,
  length: Length,
  progress: number,
) {
  const target = new Vector3(0, 1.17 * (1 - progress), 0);
  camera.position.set(0, 3.92, 13.1).lerp(end.position, progress);
  camera.lookAt(target);
  camera.aspect = end.aspect;
  const span = (cam: PerspectiveCamera) => -new Vector3(0, 2.35, 4.5).applyMatrix4(cam.matrixWorldInverse).z;
  camera.updateMatrixWorld();
  const full = 2 * span(end) * Math.tan((end.fov * Math.PI) / 360) * end.aspect;
  const width = (length + 1.4) * (1 - progress) + full * progress;
  camera.fov = (360 / Math.PI) * Math.atan(width / (2 * span(camera) * end.aspect));
  camera.updateProjectionMatrix();
}

// The tunnel and floor shots have two subjects. On narrower displays
// widen the vertical lens just enough to protect their horizontal framing.
export function introCamera(
  camera: PerspectiveCamera,
  length: Length,
  aspect: number,
  shot: "Floor" | "Gold gate" | "Crimson gate",
) {
  const floor = shot === "Floor";
  camera.aspect = aspect;
  if (floor) {
    camera.position.set(2.45, 0.54, 4.88);
    camera.lookAt(-1.8, 1.04, 1.16);
  } else {
    const side = shot === "Gold gate" ? -1 : 1;
    camera.position.set(-side * 1.6, 1.07, 0);
    camera.lookAt(side * (length / 2 + 2), 2.45, 0);
  }
  const lens = Math.tan(((floor ? 51 : 48) * Math.PI) / 360);
  const minAspect = floor ? 1.44 : 1.32;
  camera.fov = (360 / Math.PI) * Math.atan(lens * Math.max(1, minAspect / aspect));
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}
