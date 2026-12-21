import * as T from "three";
import { paint, type Brush } from "../track/kit";
import { depth, runoff, type Length } from "./court";

const ink = "#262122",
  chalk = "#fff8df";
export const teams = [
  { name: "GOLD", color: "#ffcd25", dark: "#d68910" },
  { name: "CRIMSON", color: "#ff413b", dark: "#ac2327" },
] as const;

function maple(c: Brush, width: number, height: number) {
  let seed = 139;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  c.fillStyle = "#a56b41";
  c.fillRect(0, 0, width, height);
  for (let y = 0; y < height; y += 24) {
    for (let x = -random() * 280; x < width; ) {
      const w = 210 + random() * 240;
      c.fillStyle = `hsl(${31 + random() * 4} 70% ${69 + random() * 9}%)`;
      c.fillRect(x, y, w - 0.7, 23.3);
      // Thin grain follows the length of each individual plank.
      for (let i = 0; i < 26; i++) {
        const a = random() * 0.65;
        const h = y + 2 + random() * 19;
        c.strokeStyle = random() < 0.6 ? "#99471117" : "#fffbe629";
        c.lineWidth = 0.25 + random() * 1.25;
        c.beginPath();
        c.moveTo(x + w * a, h);
        c.quadraticCurveTo(x + w * (a + 0.13), h + random() * 4 - 2, x + w * (a + 0.35), h);
        c.stroke();
      }
      x += w;
    }
  }
}

function crest(c: Brush) {
  // The two halves of the center circle echo the face of the Arcade mascot.
  for (const [radius, color] of [
    [1.55, chalk],
    [1.48, ink],
    [1.35, chalk],
    [1.32, ink],
  ] as const) {
    c.fillStyle = color;
    c.beginPath();
    c.arc(0, 0, radius, 0, Math.PI * 2);
    c.fill();
  }
  c.save();
  c.rotate(-0.14);
  function panel(w: number, h: number, r: number, color: string) {
    c.fillStyle = color;
    c.beginPath();
    c.roundRect(-w / 2, -h / 2, w, h, r);
    c.fill();
  }
  panel(1.78, 1.39, 0.52, teams[0].color);
  panel(1.49, 0.9, 0.28, ink);
  for (const x of [-0.29, 0.29]) {
    c.save();
    c.translate(x, 0);
    panel(0.18, 0.46, 0.07, chalk);
    c.restore();
  }
  c.restore();
}

export function floor(length: Length) {
  const w = length + 2 * runoff,
    h = depth + 2 * runoff;
  const scale = 144;
  const map = paint(w * scale, h * scale, (c) => {
    maple(c, w * scale, h * scale);
    c.translate((w * scale) / 2, (h * scale) / 2);
    c.scale(scale, scale);
    const end = length / 2,
      side = depth / 2;
    c.fillStyle = "#1a1619f3";
    c.beginPath();
    c.rect(-w / 2, -h / 2, w, h);
    c.rect(-end, -side, length, depth);
    c.fill("evenodd");
    for (const [i, team] of teams.entries()) {
      c.save();
      if (i) c.rotate(Math.PI);
      // Centre stripe, attack lines and a contrasting semicircle at each end.
      c.fillStyle = team.color;
      c.fillRect(-end - 0.28, -side - 0.28, 0.28, depth + 0.56);
      for (const sign of [-1, 1]) c.fillRect(-end, sign * 5.14 - 0.14, end - 0.05, 0.28);
      c.globalAlpha = 0.17;
      c.fillRect(-end, -side, 2.2, depth);
      c.globalAlpha = 1;
      c.beginPath();
      c.arc(-end, 0, 3.1, -Math.PI / 2, Math.PI / 2);
      c.fillStyle = i ? "#de2c27da" : "#ffc414db";
      c.fill();
      c.lineWidth = 0.11;
      c.strokeStyle = chalk;
      c.stroke();
      c.fillStyle = chalk;
      c.fillRect(-3.05, -side, 0.075, depth);
      c.lineWidth = 0.055;
      c.beginPath();
      c.arc(-end, 0, 1.7, -Math.PI / 2, Math.PI / 2);
      c.stroke();
      c.fillRect(-end, -0.05, 1.7, 0.1);
      for (let k = 0; k < 6; k++) {
        c.fillStyle = team.color;
        c.save();
        c.translate(-end + 0.5 + k * 0.35, 5.81);
        c.transform(1, 0, -0.55, 1, 0, 0);
        c.fillRect(0, -0.24, 0.2, 0.48);
        c.restore();
      }
      c.save();
      c.translate(-end - 1.04, 0);
      c.rotate(-Math.PI / 2);
      c.fillStyle = chalk;
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.font = "900 90px Arial, sans-serif";
      c.scale(0.009, 0.009);
      c.fillText(team.name, 0, 4);
      c.restore();
      c.restore();
    }
    c.lineWidth = 0.11;
    c.strokeStyle = chalk;
    c.strokeRect(-end, -side, length, depth);
    c.fillStyle = ink;
    c.fillRect(-0.13, -side, 0.26, depth);
    c.fillStyle = chalk;
    c.fillRect(-0.05, -side, 0.1, depth);
    c.save();
    c.scale(0.7, 0.7);
    crest(c);
    c.restore();
    for (const s of [-1, 1]) {
      c.save();
      c.translate(0, s * 5.93);

      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillStyle = chalk;
      c.scale(0.01, 0.01);
      c.font = "900 72px Arial, sans-serif";
      c.fillText(s < 0 ? "D O D G E B A L L" : "A R C A D E", 0, 3);
      c.restore();
    }
    const wash = c.createRadialGradient(0, 0, 2, 0, 0, w * 0.57);
    wash.addColorStop(0, "#fff1be16");
    wash.addColorStop(0.73, "#461d0c13");
    wash.addColorStop(1, "#0e080849");
    c.fillStyle = wash;
    c.fillRect(-w / 2, -h / 2, w, h);
  });
  const surface = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshStandardMaterial({ map, roughness: 0.74 }));
  surface.rotation.x = -Math.PI / 2;
  surface.receiveShadow = true;
  return surface;
}
