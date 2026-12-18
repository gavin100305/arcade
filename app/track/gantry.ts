import * as T from "three";
import { frame } from "./circuit";
import { basis, paint, white, ink, yellow, type Kit } from "./kit";

function banner() {
  return paint(2048, 224, (c) => {
    const sky = c.createLinearGradient(0, 0, 0, 224);
    sky.addColorStop(0, "#1e3860");
    sky.addColorStop(1, "#0a1329");
    c.fillStyle = sky;
    c.fillRect(0, 0, 2048, 224);
    for (const side of [0, 1]) {
      c.save();
      if (side) {
        c.translate(2048, 0);
        c.scale(-1, 1);
      }
      c.transform(1, 0, -0.32, 1, 0, 0);
      for (let i = 0; i < 5; i++)
        for (let j = 0; j < 4; j++) {
          if ((i + j) % 2) continue;
          c.fillStyle = i < 3 ? "#ffffff" : "#7b9fc8";
          c.fillRect(i * 56, j * 56, 56, 56);
        }
      for (let i = 0; i < 3; i++) {
        c.fillStyle = ["#ff6641", "#ffa42b", "#ffdf42"][i];
        c.fillRect(294 + 34 * i, 0, 24, 224);
      }
      c.restore();
    }
    c.font = "italic 1000 154px Arial Black, sans-serif";
    c.textAlign = "center";
    c.fillStyle = "#fffdf5";
    c.fillText("SUNBURST", 815, 167, 745);
    c.fillStyle = "#ffdb31";
    c.fillText("KEYS", 1420, 167, 350);
  });
}
export function gantry({ scene, beam, put, sign }: Kit) {
  const f = frame(0),
    q = basis(f);
  const at = (x: number, y: number, z = 0) => f.at(x, y).addScaledVector(f.forward, -z);
  const steel = 0x8298ae,
    black = 0x0a101e;
  for (const side of [-1, 1]) {
    const x = side * 12.25;
    put("soft", ink, at(x, 1), 1.45, 2.5, 2.95, q);
    put("box", yellow, at(x, 2.25), 1.48, 0.19, 2.98, q);
    for (const z of [-1, 1]) {
      beam(at(x, 2, z), at(x, 10, z), 0.48, white);
      beam(at(x, 5.5, z), at(side * 9.35, 8.55, z), 0.38, yellow);
      beam(at(x, 7, z), at(side * 10.7, 8.6, z), 0.22, steel);
    }
    for (let i = 0; i < 6; i++) {
      const z = i % 2 ? 1 : -1;
      beam(at(x, 2.4 + i, z), at(x, 3.4 + i, -z), 0.17, steel);
    }
    put("soft", yellow, at(x, 9.6), 0.87, 2.66, 2.52, q);
    put("box", steel, at(side * 2, 8.12, 0.28), 0.15, 0.84, 0.3, q);
  }
  put("soft", ink, at(0, 9.6), 24.16, 2.52, 2.18, q);
  const logo = banner();
  for (const dir of [-1, 1]) {
    beam(at(-12.4, 8.45, dir), at(12.4, 8.45, dir), 0.25, steel);
    beam(at(-12.4, 10.75, dir), at(12.4, 10.75, dir), 0.25, white);
    put("box", yellow, at(0, 8.43, dir * 1.14), 24, 0.105, 0.16, q);
    sign(
      logo,
      at(0, 9.62, dir * 1.13),
      23.7,
      2.24,
      q.clone().multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), dir === 1 ? 0 : Math.PI)),
    );
  }
  // A common housing with individual hoods and circular LED lenses.
  put("soft", black, at(0, 7.24, 0.3), 5.86, 1.83, 0.72, q);
  const lamp = new T.MeshBasicMaterial({
    map: paint(128, 128, (c) => {
      const glow = c.createRadialGradient(64, 57, 12, 64, 64, 64);
      glow.addColorStop(0, "#fff");
      glow.addColorStop(0.82, "#eee");
      glow.addColorStop(1, "#666");
      c.fillStyle = glow;
      c.fillRect(0, 0, 128, 128);
      c.fillStyle = "#14162755";
      for (let i = 0; i < 128; i += 12) for (let j = 0; j < 128; j += 12) c.fillRect(i, j, 4, 4);
    }),
  });
  const lens = new T.CircleGeometry(0.292, 32);
  for (let i = -2; i <= 2; i++) {
    const x = i * 1.12;
    put("soft", ink, at(x, 7.24, 0.7), 1.02, 1.72, 0.22, q);
    for (const y of [6.85, 7.63]) {
      const axis = q.clone().multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), Math.PI / 2));
      put("pole", black, at(x, y, 0.84), 0.745, 0.21, 0.745, axis);
      put("soft", black, at(x, y + 0.32, 1), 0.82, 0.105, 0.45, q);
      const light = new T.Mesh(lens, lamp);
      light.position.copy(at(x, y, 0.96));
      light.quaternion.copy(q);
      scene.add(light);
    }
  }
  return (go: boolean) => lamp.color.set(go ? 0x3bff93 : 0xff392a);
}
