import * as T from "three";
import { paint } from "./kit";

// Soft scatter is batched into a single camera-facing point cloud.
export function halos(scene: T.Scene, points: T.Vector3[], color: number, size: number) {
  const map = paint(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, "#fff");
    g.addColorStop(0.09, "#ffffffa8");
    g.addColorStop(0.32, "#ffffff33");
    g.addColorStop(1, "#ffffff00");
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  });
  const cloud = new T.Points(
    new T.BufferGeometry().setFromPoints(points),
    new T.PointsMaterial({
      color,
      map,
      size,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
  scene.add(cloud);
  return cloud;
}
