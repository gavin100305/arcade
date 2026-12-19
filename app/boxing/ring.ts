import { scale } from "./ropes";
import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { paint } from "../track/kit";

export const red = 0xff3044,
  blue = 0x287aff,
  gold = 0xffc831,
  ink = 0x101429;
export function box(
  parent: T.Object3D,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  color: number | T.Material,
  r = 0,
) {
  const mesh = new T.Mesh(
    r ? new RoundedBoxGeometry(w, h, d, 2, r) : new T.BoxGeometry(w, h, d),
    typeof color === "number" ? new T.MeshStandardMaterial({ color }) : color,
  );
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}
export const lit = (color: number) => new T.MeshBasicMaterial({ color });
export function sign(
  parent: T.Object3D,
  map: T.Texture,
  w: number,
  h: number,
  y: number,
  z: number,
) {
  const panel = new T.Mesh(
    new T.PlaneGeometry(w, h),
    new T.MeshBasicMaterial({ map }),
  );
  panel.position.set(0, y, z);
  parent.add(panel);
  return panel;
}
export function label(
  c: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number,
  color = "#fff9e4",
) {
  c.fillStyle = color;
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.font = "italic 1000 " + size + "px Arial, sans-serif";
  c.fillText(text, x, y);
}
function emblem(c: CanvasRenderingContext2D) {
  c.save();
  c.translate(1024, 960);
  c.rotate(-0.1);
  for (const [w, h, color] of [
    [460, 350, "#ffbf1f"],
    [374, 230, "#11182e"],
  ] as const) {
    c.fillStyle = color;
    c.beginPath();
    c.roundRect(-w / 2, -h / 2, w, h, h * 0.31);
    c.fill();
  }
  for (const x of [-72, 72]) {
    c.fillStyle = "#fff";
    c.beginPath();
    c.roundRect(x - 22, -58, 44, 116, 17);
    c.fill();
  }
  c.restore();
}
function mat() {
  return paint(2048, 2048, (c) => {
    c.fillStyle = "#437bd0";
    c.fillRect(0, 0, 2048, 2048);
    for (const s of [0, 1, 2, 3]) {
      c.save();
      c.translate(1024, 1024);
      c.rotate((s * Math.PI) / 2);
      c.translate(-1024, -1024);
      c.fillStyle = ["#f63245", "#dae7fe", "#1547bb", "#dae7fe"][s];
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(770, 0);
      c.lineTo(0, 770);
      c.fill();
      c.fillStyle = "#122953";
      c.fillRect(0, 0, 2048, 124);
      label(c, "★    A R C A D E    ★", 1024, 170, 46);
      c.restore();
    }
    c.strokeStyle = "#d6eaff";
    c.lineWidth = 10;
    c.strokeRect(185, 185, 1678, 1678);
    for (const radius of [435, 460, 540]) {
      c.beginPath();
      c.arc(1024, 1024, radius, 0, Math.PI * 2);
      c.lineWidth = radius === 460 ? 42 : 6;
      c.strokeStyle = radius === 460 ? "#152c58" : "#d6eaff";
      c.stroke();
      if (radius === 435) {
        c.fillStyle = "#244993";
        c.fill();
      }
    }
    for (let i = 0; i < 24; i++) {
      const a = (i * Math.PI) / 12;
      label(c, "★", 1024 + 501 * Math.cos(a), 1024 + 501 * Math.sin(a), 50);
    }
    emblem(c);
    label(c, "ARCADE", 1024, 1228, 153);
    label(c, "B O X I N G", 1024, 1340, 53, "#ffc831");
  });
}
export function banner(title: string, color = "#ffbf28") {
  return paint(1024, 128, (c) => {
    c.fillStyle = "#111528";
    c.fillRect(0, 0, 1024, 128);
    for (const side of [-1, 1])
      for (let i = 0; i < 7; i++) {
        c.save();
        c.translate(512 + side * (280 + i * 40), 64);
        c.transform(side, 0, 0, 1, 0, 0);
        c.fillStyle = i % 3 ? color : "#fff6de";
        c.beginPath();
        c.moveTo(0, 0);
        for (const [x, y] of [
          [40, -64],
          [64, -64],
          [24, 0],
          [64, 64],
          [40, 64],
        ])
          c.lineTo(x, y);
        c.fill();
        c.restore();
      }
    label(c, title, 512, 70, Math.min(94, 785 / title.length));
  });
}
export function ring(parent: T.Scene) {
  const scene = new T.Group();
  scene.scale.set(scale, 1, scale);
  parent.add(scene);
  box(scene, 9, 1.1, 9, 0, -0.59, 0, ink, 0.08);
  const canvas = new T.Mesh(
    new T.PlaneGeometry(9, 9),
    new T.MeshStandardMaterial({ map: mat() }),
  );
  canvas.rotation.x = -Math.PI / 2;
  canvas.receiveShadow = true;
  scene.add(canvas);
  const apron = banner("FIGHT NIGHT");
  const flank = banner("ARCADE");
  const ropes: T.Mesh[][] = [];
  for (let i = 0; i < 4; i++) {
    const side = new T.Group();
    side.rotation.y = (i * Math.PI) / 2;
    scene.add(side);
    const color = [blue, 0xfdf4e8, red, 0xfdf4e8][i];
    if (i % 2 === 0) {
      for (const x of [-2.78, 2.78])
        sign(side, flank, 3.38, 0.72, -0.58, 4.506).position.x = x;
    } else sign(side, apron, 8.96, 1.02, -0.58, 4.506);
    box(side, 9.05, 0.1, 0.14, 0, -0.055, 4.49, 0x1b2338, 0.04);
    box(side, 9, 0.035, 0.04, 0, -1.09, 4.51, lit(gold));
    box(side, 0.34, 3.1, 0.34, 3.95, 0.4, 3.95, color, 0.08);
    const pad = box(side, 0.55, 1.79, 0.49, 3.75, 1, 3.75, color, 0.13);
    pad.rotation.y = Math.PI / 4;
    for (let k = 0; k < 3; k++)
      box(
        side,
        0.57,
        0.09,
        0.5,
        3.75,
        0.51 + k * 0.48,
        3.75,
        ink,
        0.04,
      ).rotation.y = Math.PI / 4;
    ropes[i] = [];
    for (let j = 0; j < 4; j++) {
      const rope = new T.Mesh(
        new T.CylinderGeometry(0.045, 0.045, 7.88, 12, 64),
        new T.MeshStandardMaterial({
          color: [blue, 0xfffaf4, 0xfffaf4, red][j],
        }),
      );
      rope.rotation.z = Math.PI / 2;
      rope.position.set(0, 0.4 + j * 0.42, 3.95);
      side.add(rope);
      ropes[i].push(rope);
    }
    for (const x of [-2.15, 2.15])
      box(side, 0.087, 1.34, 0.1, x, 1.03, 3.95, 0x1c253e, 0.025);
    if (i % 2 === 0)
      for (let j = 0; j < 4; j++) {
        box(
          side,
          2,
          0.275 * (j + 1),
          0.45,
          0,
          -1.15 + 0.1375 * (j + 1),
          6.075 - 0.45 * j,
          0x344260,
          0.025,
        );
        box(
          side,
          2,
          0.04,
          0.06,
          0,
          -1.15 + 0.275 * (j + 1),
          6.28 - 0.45 * j,
          lit(gold),
        );
      }
  }
  return ropes;
}
