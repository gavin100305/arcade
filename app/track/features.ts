import { frame } from "./circuit";
import { V, type Kit, basis, white, ink, yellow, red, blue, paint } from "./kit";

// Obstacles are measured along the centreline. Keep the racing line clear through blind bends.
export const barriers = [
  { distance: 188, side: 1 },
  { distance: 276, side: -1 },
  { distance: 866, side: 1 },
  { distance: 935, side: -1 },
  { distance: 1230, side: 1 },
  { distance: 1300, side: -1 },
  { distance: 1840, side: -1 },
  { distance: 1920, side: 1 },
  { distance: 2510, side: 1 },
  { distance: 2570, side: -1 },
];
export function features({ put, sign, rand, beam }: Kit) {
  for (const { distance, side } of barriers) {
    for (let i = 0; i < 4; i++) {
      const f = frame(distance + i * 1.2);
      const x = side * (9 - i * 1.33),
        q = basis(f);
      put("soft", i % 2 ? yellow : ink, f.at(x, 0.72), 1.55, 1.44, 2.35, q);
      put("box", white, f.at(x, 1.04).addScaledVector(f.forward, -1.18), 1.19, 0.24, 0.04, q);
    }
    for (let i = 0; i < 5; i++) {
      const f = frame(distance - 19 + i * 4),
        x = side * (9 - i * 0.85);
      put("box", ink, f.at(x, 0.08), 0.86, 0.16, 0.86, basis(f));
      put("tip", 0xff561a, f.at(x, 0.74), 0.79, 1.37, 0.79, basis(f));
      put("cone", white, f.at(x, 0.71), 0.46, 0.24, 0.46, basis(f));
    }
  }
  const banner = paint(1024, 160, (c) => {
    c.fillStyle = "#17315c";
    c.fillRect(0, 0, 1024, 160);
    c.fillStyle = "#ffcd23";
    c.font = "italic 900 104px Arial Black, sans-serif";
    c.textAlign = "center";
    c.fillText("ARCADE   ///   01", 512, 118);
  });
  for (const [start, end, side] of [
    [-42, 64, 1],
    [345, 406, -1],
    [1140, 1220, 1],
    [1750, 1810, 1],
    [2190, 2240, -1],
  ]) {
    for (let d = start; d < end; d += 14) {
      const f = frame(d),
        q = basis(f);
      for (const edge of [16, 25]) {
        const support = f.at(side * edge, -2);
        beam(support.clone().setY(-1), support, 1.7, 0xb5c4ce);
      }
      put("box", ink, f.at(side * 21, -1), 13, 7, 14, q);
      for (let i = 0; i < 5; i++) {
        const x = side * (16 + i * 2.3);
        put("box", blue, f.at(x, 2 + i), 2.4, 1.6, 14, q);
        for (let j = -6; j <= 6; j += 1.3) {
          const p = f.at(x, 3.25 + i).addScaledVector(f.forward, j + rand() * 0.3);
          put("soft", [red, blue, yellow, white, 0x1ce6be][Math.floor(rand() * 5)], p, 1.08, 1.15, 1.07, q);
          put(
            "soft",
            ink,
            p
              .clone()
              .addScaledVector(f.right, -side * 0.49)
              .add(new V(0, 0.08, 0)),
            0.23,
            0.52,
            0.85,
            q,
          );
        }
      }
      for (const z of [-6, 6])
        put("pole", white, f.at(side * 26, 6).addScaledVector(f.forward, z), 0.52, 13, 0.52, q);
      put("box", white, f.at(side * 21, 12), 15, 0.6, 14.3, q);
      put("box", red, f.at(side * 13.6, 12), 0.6, 1.05, 14.3, q);
    }
  }
  for (const d of [70, 357, 915, 1270, 1700, 1990, 2275, 2670, 2920]) {
    const f = frame(d),
      q = basis(f);
    for (const side of [-1, 1]) {
      const x = side * 17;
      const post = f.at(x, 6);
      beam(post, post.clone().setY(-1), 0.55, ink);
      put("box", yellow, f.at(x, 6), 10, 2.2, 0.4, q);
      sign(banner, f.at(x, 6).addScaledVector(f.forward, -0.22), 9.7, 1.8, q);
    }
  }
}
