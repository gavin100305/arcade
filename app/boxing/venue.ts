import * as T from "three";
import { type Kit, paint, rotation, V } from "../track/kit";
import { blue, red, box, sign, lit, ink, gold, label } from "./ring";
import { runwayStart } from "./timing";

// The upper decks use a continuous bank of seats with individual instanced
// silhouettes. Reserve the articulated rigs for spectators close to the aisle.
export function upperBowl(set: Kit) {
  const polar = (a: number, r: number, h: number) =>
    new V(Math.sin(a) * r, h, Math.cos(a) * r);
  const light = new T.MeshBasicMaterial({ color: 0xffffff });
  const bulbs: T.Vector3[] = [];
  const tau = Math.PI * 2;
  const rail = paint(2048, 96, (c) => {
    c.fillStyle = "#0b1025";
    c.fillRect(0, 0, 2048, 96);
    for (let i = 0; i < 4; i++) {
      c.fillStyle = i % 2 ? "#3265df" : "#e42d43";
      c.fillRect(i * 512, 0, 512, 7);
      label(c, i % 2 ? "★   ARCADE   ★" : "FIGHT NIGHT", i * 512 + 256, 51, 48);
    }
  });
  rail.wrapS = T.RepeatWrapping;
  rail.repeat.x = 6;
  for (const [start, base] of [
    [22.6, 10.2],
    [33.7, 18.6],
  ]) {
    const band = new T.Mesh(
      new T.CylinderGeometry(start, start, 1.35, 96, 1, true),
      new T.MeshBasicMaterial({ map: rail, side: T.BackSide }),
    );
    band.position.y = base - 0.74;
    set.scene.add(band);
    for (let row = 0; row < 9; row++) {
      const r = start + row * 1.13,
        h = base + row * 0.76;
      const n = Math.floor(r * 6);
      for (let j = 0; j < n; j++) {
        const a = (tau * (j + 0.5 * (row % 2))) / n,
          q = rotation(a);
        set.put("box", 0x111531, polar(a, r, h - 0.49), 1.15, 1.05, 1.32, q);
        if (j % 19 === 0) {
          bulbs.push(polar(a, r - 0.4, h + 0.06));
          continue;
        }
        const tint = [
          0x373961, 0x98533e, 0x434d80, 0x844050, 0xe7c689, 0x384277,
        ][Math.floor(set.rand() * 6)];
        set.put("box", 0x252944, polar(a, r, h + 0.4), 0.57, 0.8, 0.43, q);
        set.put(
          "box",
          tint,
          polar(a, r, h + 0.98 + set.rand() * 0.21),
          0.67,
          0.55,
          0.54,
          q,
        );
        if (set.rand() < 0.075) bulbs.push(polar(a, r - 0.34, h + 0.98));
      }
    }
  }
  for (let i = 0; i < 64; i++) {
    const a = (i * tau) / 64,
      b = ((i + 1) * tau) / 64;
    for (const [r, y] of [
      [14, 14],
      [31, 26.4],
      [43, 28],
    ]) {
      set.beam(polar(a, r, y), polar(b, r, y), 0.18, 0x4d5276);
      set.beam(polar(a, r, y + 0.85), polar(b, r, y + 0.85), 0.13, 0x363a56);
      set.beam(polar(a, r, y), polar(b, r, y + 0.85), 0.1, 0x4d5276);
      if (i % 4 === 0)
        set.beam(polar(a, r, y), polar(a, 6, 29), 0.19, 0x3b4266);
      if (i % 2 === 0)
        for (let j = -2; j <= 2; j++)
          bulbs.push(polar(a + (j * 0.37) / r, r, y - 0.25));
    }
  }
  const lamps = new T.InstancedMesh(new T.BoxGeometry(), light, bulbs.length);
  const matrix = new T.Matrix4();
  bulbs.forEach((p, i) => {
    const size = p.y >= 26 || Math.abs(p.y - 13.75) < 0.01 ? 0.26 : 0.083;
    lamps.setMatrixAt(i, matrix.makeScale(size, size, size).setPosition(p));
  });
  set.scene.add(lamps);
}
export function runway(set: Kit, s: number, board: T.Texture) {
  const wing = new T.Group();
  wing.rotation.y = s === 1 ? Math.PI : 0;
  set.scene.add(wing);
  const tint = s === 1 ? blue : red,
    color = lit(tint),
    ice = lit(0xfff2d5);
  const stage = runwayStart - 1;
  const tread = paint(512, 2048, (c) => {
    c.fillStyle = "#1c2033";
    c.fillRect(0, 0, 512, 2048);
    for (let j = 0; j < 2048; j += 96) {
      c.fillStyle = "#131524";
      c.fillRect(0, j, 512, 3);
      c.fillStyle = "#383950";
      for (const x of [29, 478]) c.fillRect(x, j + 7, 5, 5);
    }
    c.save();
    c.translate(256, 1000);
    c.rotate(-Math.PI / 2);
    label(c, "A R C A D E", 0, 0, 149, "#292d44");
    c.restore();
  });
  const walk = sign(wing, tread, 6, 27, -1.11, -20);
  walk.rotation.x = -Math.PI / 2;
  box(wing, 23, 11, 0.6, 0, 4.26, -stage - 4, ink);
  const marquee = sign(wing, board, 10, 4.7, 6.63, -stage);
  const strips: T.Mesh[] = [];
  for (const x of [-1, 1]) {
    box(wing, 0.22, 1.2, 22, x * 3.02, -0.55, -18.9, ink);
    box(wing, 0.15, 0.055, 22, x * 3.02, 0.06, -18.9, color);
    box(wing, 0.11, 0.028, 23, x * 2.77, -1.08, -18.45, ice);
    for (let i = 0; i < 22; i++) {
      const z = 7.6 + i;
      box(wing, 0.08, 0.96, 0.065, x * 2.88, -0.52, -z, 0x464963);
      strips.push(box(wing, 0.27, 0.025, 0.63, x * 2.47, -1.075, -z, color));
    }
    for (let i = 0; i < 6; i++) {
      const edge = i % 2 ? ice : color;
      box(wing, 0.18, 5.2, 0.12, x * 2.83, 1.45, -stage - i * 0.64, edge);
      box(wing, 2.86, 0.18, 0.12, x * 1.42, 4.03, -stage - i * 0.64, edge);
    }
    for (let i = 0; i < 4; i++) {
      const px = x * (4 + i * 1.96),
        h = 10 - i * 1.3;
      box(wing, 1.83, h, 0.5, px, h / 2 - 1, -stage - 0.92, ink);
      for (let j = 0; j < 5; j++)
        box(
          wing,
          1.74,
          0.13,
          0.09,
          px,
          h * (0.26 + 0.119 * j),
          -stage - 0.62,
          j === 2 ? ice : color,
        ).rotation.z = -x * 0.41;
      box(wing, 0.1, h, 0.2, px + x * 0.9, h / 2 - 1, -stage - 0.47, color);
    }
    for (const offset of [0, 0.62]) {
      const a = new V(x * (5.36 + offset), -1, s * 29.22);
      set.beam(a, a.clone().setY(11), 0.14, 0xadb9d0);
    }
    for (let j = 0; j < 12; j++)
      set.beam(
        new V(x * 5.36, j - 1, s * 29.22),
        new V(x * 5.98, j, s * 29.22),
        0.09,
        0xc4ccdd,
      );
    for (let j = 0; j < 7; j++)
      box(wing, 0.37, 0.37, 0.35, x * (0.42 + j * 0.72), 9.38, -stage, ice);
  }
  const chase = lit(gold);
  return {
    marquee,
    update(t: number) {
      strips.forEach(
        (mesh, i) =>
          (mesh.material =
            (Math.floor(t * 9) + (i % 22)) % 7 === 0 ? chase : color),
      );
    },
  };
}
