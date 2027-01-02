import * as T from "three";
import { frame, length, weather } from "./circuit";
import { basis, type Kit, V, paint } from "./kit";
import { districts } from "./city-districts";
import { blocks } from "./city-blocks";
import { halos } from "./city-light";

export function city(world: Kit) {
  const { scene, put, beam } = world;
  const night = weather === "night";
  put("box", 0x404859, new V(0, -1, 0), 2400, 2, 2400);
  blocks(world);
  const harbour = districts(world);
  const bulbs: T.Vector3[] = [];
  for (let d = 0; d < length; d += 32) {
    if (d >= 2380 && d <= 2670) continue;
    const f = frame(d),
      q = basis(f);
    for (const s of [-1, 1]) {
      const x = 11.45 * s;
      const base = f.at(x, 0.21);
      put("pole", 0x273447, f.at(x, 4.6), 0.18, 9, 0.18);
      put("pole", 0x192434, f.at(x, 0.76), 0.41, 1.1, 0.41);
      beam(f.at(x, 8.9), f.at(s * 8, 9.45), 0.15, 0x435066);
      put("soft", 0x303644, f.at(s * 8, 9.45), 1.85, 0.26, 0.68, q);
      bulbs.push(f.at(s * 8, 9.27));
      if (d % 96 === 0) put("box", 0x394052, base.addScaledVector(f.forward, 2), 0.78, 1.7, 0.65, q);
    }
  }
  for (const d of [602, 1060, 2940]) {
    const f = frame(d),
      q = basis(f);
    put("box", 0x25384d, f.at(0, 12), 39, 4.5, 5, q);
    for (const y of [9.7, 14.25]) put("box", 0x92a3b1, f.at(0, y), 40, 0.38, 5.44, q);
    for (let x = -18; x <= 18; x += 2)
      put("box", x % 6 ? 0x6397a8 : 0xffdfad, f.at(x, 12), 1.83, 3.45, 5.15, q);
    for (const s of [-1, 1]) put("box", 0x667085, f.at(s * 14, 5), 1.68, 10, 5, q);
  }
  const signals: T.Vector3[] = [];
  const streetNames = [
    "CENTRAL AVE",
    "MARKET ST",
    "HEIGHTS",
    "SKYLINE DR",
    "MUSEUM ROW",
    "WEST END",
    "EXCHANGE",
    "STATION",
    "UNION SQ",
  ];
  let junction = 0;
  for (const d of [126, 438, 691, 995, 1220, 1530, 2225, 2890, 3280]) {
    const f = frame(d),
      q = basis(f);
    const label = streetNames[junction++];
    const map = paint(512, 128, (c) => {
      c.fillStyle = "#075d54";
      c.fillRect(0, 0, 512, 128);
      c.strokeStyle = "#edfff5";
      c.lineWidth = 4;
      c.strokeRect(6, 6, 500, 116);
      c.fillStyle = "#fff";
      c.font = "bold 52px sans-serif";
      c.textAlign = "center";
      c.fillText(label, 256, 85, 466);
    });
    world.sign(map, f.at(-3, 7.2).addScaledVector(f.forward, -0.18), 4.8, 1.2, q);
    for (let x = -9; x <= 9; x += 1.5) put("box", 0xdeddd1, f.at(x, 0.036), 0.82, 0.025, 3.3, q);
    beam(f.at(-11, 0.2), f.at(-11, 7.9), 0.24, 0x333741);
    beam(f.at(-11, 7.9), f.at(8, 7.9), 0.21, 0x333741);
    for (const x of [-6, 0, 6]) {
      put("soft", 0x181b28, f.at(x, 7), 0.87, 1.98, 0.56, q);
      signals.push(f.at(x, 6.47).addScaledVector(f.forward, -0.32));
    }
  }
  const green = new T.InstancedMesh(
    new T.SphereGeometry(0.215, 10, 8),
    new T.MeshBasicMaterial({ color: 0x45ffba }),
    signals.length,
  );
  signals.forEach((p, i) => green.setMatrixAt(i, new T.Matrix4().makeTranslation(p)));
  scene.add(green);
  if (night) halos(scene, signals, 0x44ff99, 3);
  const lights = new T.InstancedMesh(
    new T.BoxGeometry(1.65, 0.11, 0.54),
    new T.MeshBasicMaterial({ color: night ? 0xffedc4 : 0xbcc5cc }),
    bulbs.length,
  );
  bulbs.forEach((p, i) => lights.setMatrixAt(i, new T.Matrix4().makeTranslation(p)));
  scene.add(lights);
  if (night) halos(scene, bulbs, 0xffcf8d, 9);
  const wash = new T.PointLight(0xffd39c, 0, 23, 2);
  if (night) scene.add(wash);
  return (time: number, camera: T.Camera) => {
    harbour(time);
    if (!night) return;
    let nearest = Infinity;
    for (let i = 0; i < bulbs.length; i += 2) {
      const distance = bulbs[i].distanceToSquared(camera.position);
      if (distance < nearest) {
        nearest = distance;
        wash.position.lerpVectors(bulbs[i], bulbs[i + 1], 0.5);
      }
    }
    wash.intensity = 135 * (1 - T.MathUtils.smoothstep(nearest, 120, 340));
  };
}
