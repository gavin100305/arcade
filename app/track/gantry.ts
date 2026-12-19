import { trackNames } from "../../lib/pairing/lobby";
import * as T from "three";
import { circuit, frame } from "./circuit";
import { basis, paint, white, ink, yellow, type Kit } from "./kit";

function banner() {
  return paint(2048, 224, (c) => {
    const sky = c.createLinearGradient(0, 0, 0, 224);
    sky.addColorStop(0, "#1e3860");
    sky.addColorStop(1, "#0a1329");
    c.fillStyle = sky;
    c.fillRect(0, 0, 2048, 224);
    // A sunset over the Keys, with the waves cut into the disc.
    for (const x of [225, 1823]) {
      c.save();
      c.translate(x, 112);
      const sun = c.createLinearGradient(0, -90, 0, 80);
      sun.addColorStop(0, "#ffdf41");
      sun.addColorStop(1, "#ff692e");
      c.fillStyle = sun;
      c.beginPath();
      c.arc(0, 0, 86, Math.PI, Math.PI * 2);
      c.fill();
      for (let i = 0; i < 3; i++) {
        c.fillStyle = ["#ffc229", "#47dcea", "#12a5d2"][i];
        c.beginPath();
        c.moveTo(-100, 14 + i * 24);
        c.bezierCurveTo(-48, 34 + i * 24, 30, -14 + i * 24, 100, 14 + i * 24);
        c.bezierCurveTo(42, 9 + i * 24, -37, 53 + i * 24, -100, 14 + i * 24);
        c.fill();
      }
      c.restore();
    }
    for (const x of [0, 1952])
      for (let i = 0; i < 2; i++)
        for (let j = 0; j < 5; j++) {
          c.fillStyle = (i + j) % 2 ? "#263e5d" : "#f7f6e9";
          c.fillRect(x + i * 48, j * 48, 48, 48);
        }
    c.font = "italic 1000 154px Arial Black, sans-serif";
    c.textAlign = "center";
    c.fillStyle = "#fffdf5";
    const [name, suffix] = trackNames[circuit].toUpperCase().split(" ");
    c.fillText(name, 803, 167, 806);
    c.fillStyle = "#ffdb31";
    c.fillText(suffix, 1490, 167, 510);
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
  put("soft", black, at(0, 7.24, 0.3), 6.76, 2.02, 0.72, q);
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
  const columns = Array.from({ length: 5 }, () => lamp.clone());
  const lens = new T.CircleGeometry(0.35, 32);
  for (let i = -2; i <= 2; i++) {
    const x = i * 1.32;
    put("soft", ink, at(x, 7.24, 0.7), 1.19, 1.88, 0.22, q);
    for (const y of [6.85, 7.63]) {
      const axis = q.clone().multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), Math.PI / 2));
      put("pole", black, at(x, y, 0.84), 0.81, 0.21, 0.81, axis);
      put("soft", black, at(x, y + 0.38, 1), 0.82, 0.105, 0.45, q);
      const light = new T.Mesh(lens, columns[i + 2]);
      light.position.copy(at(x, y, 0.96));
      light.quaternion.copy(q);
      scene.add(light);
    }
  }
  return (stage: number) =>
    columns.forEach((light, i) => light.color.set(stage === 6 ? 0x39ff85 : i < stage ? 0xff2517 : 0x391b22));
}
