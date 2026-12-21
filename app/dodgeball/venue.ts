import * as T from "three";
import { kit, paint, rotation, V, type Kit } from "../track/kit";
import { depth, runoff, type Length } from "./court";
import { floor, teams } from "./floor";

const steel = 0x322d30,
  black = 0x171519,
  cream = 0xfff6dd;
const colors = [0xffc822, 0xf53632];

function ribbon(title: string, accent: string) {
  return paint(1024, 128, (c) => {
    c.fillStyle = "#181517";
    c.fillRect(0, 0, 1024, 128);
    c.fillStyle = accent;
    c.fillRect(0, 0, 1024, 6);
    c.fillRect(0, 122, 1024, 6);
    for (const x of [0, 800]) {
      c.save();
      c.translate(x, 0);
      c.transform(1, 0, -0.45, 1, 0, 0);
      for (let i = 0; i < 5; i++) c.fillRect(75 + i * 39, 20, 20, 88);
      c.restore();
    }
    c.fillStyle = "#fff6de";
    c.textAlign = "center";
    c.font = "900 81px Arial, sans-serif";
    c.fillText(title, 512, 94, 530);
  });
}

function sidelines(set: Kit, end: number) {
  const edge = depth / 2 + runoff;
  for (const s of [-1, 1]) {
    const z = s * edge;
    const panels = Math.ceil(end);
    for (let j = 0; j < panels; j++) {
      const x = -end + ((j + 0.5) * 2 * end) / panels;
      const tint = colors[Number(x > 0)];
      set.put("soft", steel, new V(x, 0.34, z), (end * 2) / panels - 0.015, 0.68, 0.24);
      set.put("box", tint, new V(x, 0.703, z), (end * 2) / panels - 0.045, 0.036, 0.14);
      set.put("box", black, new V(x, 0.33, z - s * 0.126), (end * 2) / panels - 0.04, 0.36, 0.02);
    }
    for (const sign of [-1, 1]) {
      const z = sign * (edge + 1.04);
      const x = s * end * 0.59;
      const color = colors[Number(s > 0)];
      const fabric = s > 0 ? 0x732d31 : 0x8c6031;
      // Recessed seats with armrests, backrests, and a shared platform.
      set.put("box", black, new V(x, 0.1, z), 4.5, 0.19, 1.41);
      for (let j = -1.5; j <= 1.5; j++) {
        const px = x + j * 1.01;
        set.put("soft", steel, new V(px, 0.37, z), 0.74, 0.52, 0.73);
        set.put("soft", fabric, new V(px, 0.65, z), 0.92, 0.17, 0.89);
        set.put("soft", fabric, new V(px, 1.07, z + sign * 0.45), 0.92, 0.91, 0.22);
        set.put("box", color, new V(px, 1.27, z + sign * 0.33), 0.49, 0.09, 0.02);
      }
      set.sign(
        ribbon(sign === 1 ? "ARCADE" : teams[Number(s > 0)].name, teams[Number(s > 0)].color),
        new V(x, 0.345, sign * (edge - 0.15)),
        4.32,
        0.52,
        rotation(sign < 0 ? 0 : Math.PI),
      );
      // Leave the central door on each short side open for the teams.
      for (let k = 0; k < 3; k++) {
        const p = new V(s * end, 0.34, sign * (2.36 + k * 1.86));
        set.put("soft", steel, p, 0.3, 0.68, 1.85);
        set.put("box", color, p.clone().setY(0.7), 0.18, 0.032, 1.76);
      }
    }
  }
}

function tunnel(set: Kit, s: number, far: number) {
  const idx = Number(s > 0),
    color = colors[idx];
  const q = rotation((-s * Math.PI) / 2);
  const strip = paint(128, 128, (c) => {
    const gradient = c.createLinearGradient(0, 0, 128, 0);
    gradient.addColorStop(0, "#ffffff00");
    gradient.addColorStop(0.45, teams[idx].color);
    gradient.addColorStop(0.5, "#fff6de");
    gradient.addColorStop(0.55, teams[idx].color);
    gradient.addColorStop(1, "#ffffff00");
    c.fillStyle = gradient;
    c.fillRect(0, 0, 128, 128);
  });
  const gate = (x: number, y: number, z: number) => new V(s * (far + x), y, z);
  // Receding team lights frame the players against a backlit entrance curtain.
  const curtain = paint(512, 384, (c) => {
    const g = c.createRadialGradient(256, 390, 8, 256, 300, 333);
    g.addColorStop(0, teams[idx].color);
    g.addColorStop(0.43, idx ? "#852434" : "#955622");
    g.addColorStop(1, "#22181e");
    c.fillStyle = g;
    c.fillRect(0, 0, 512, 384);
    c.fillStyle = "#160d1650";
    for (let x = 0; x < 512; x += 17) c.fillRect(x, 0, 6, 384);
    c.fillStyle = teams[idx].color;
    c.translate(256, 169);
    c.rotate(-0.16);
    c.beginPath();
    c.roundRect(-96, -74, 192, 148, 48);
    c.fill();
    c.fillStyle = "#1e171d";
    c.beginPath();
    c.roundRect(-82, -48, 164, 96, 28);
    c.fill();
    c.fillStyle = "#fff9e6";
    for (const x of [-34, 18]) {
      c.beginPath();
      c.roundRect(x, -23, 16, 46, 6);
      c.fill();
    }
  });
  set.sign(curtain, gate(2.56, 1.8, 0), 5, 3.6, q);
  const wash = paint(512, 256, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, teams[idx].dark);
    g.addColorStop(1, "#30282a");
    c.fillStyle = g;
    c.fillRect(0, 0, 512, 256);
    c.fillStyle = "#ffefcb69";
    for (let i = 1; i < 5; i++) c.fillRect(96, 50 * i, 320, 4);
  });
  set.sign(
    wash,
    gate(-0.9, 0.015, 0),
    3.7,
    6.94,
    q.clone().multiply(new T.Quaternion().setFromAxisAngle(new V(1, 0, 0), -Math.PI / 2)),
  );
  set.put("box", black, gate(2.8, 1.85, 0), 0.4, 3.7, 5.1);
  set.put("box", steel, gate(-0.9, 3.87, 0), 7.4, 0.45, 5.9);
  set.put("box", 0x30282a, gate(-0.75, 0.006, 0), 7.1, 0.012, 5.3);
  for (const sign of [-1, 1]) {
    set.put("box", black, gate(-0.65, 1.9, sign * 2.75), 7.15, 3.85, 0.53);
    set.put("box", color, gate(-0.86, 0.03, sign * 2), 7.2, 0.035, 0.19);
  }
  for (let k = 0; k < 5; k++) {
    const x = -4.3 + k * 1.49;
    for (const z of [-2.43, 2.43]) {
      set.put("box", color, gate(x, 1.83, z), 0.26, 3.65, 0.22);
      set.put("box", cream, gate(x - 0.05, 1.8, z * 0.957), 0.13, 3.6, 0.038);
    }
    set.put("box", color, gate(x, 3.58, 0), 0.26, 0.23, 5.06);
    for (const z of [-2.43, 2.43]) {
      const led = new T.Mesh(
        new T.PlaneGeometry(0.66, 3.54),
        new T.MeshBasicMaterial({
          map: strip,
          opacity: 0.64 - k * 0.108,
          transparent: true,
          blending: T.AdditiveBlending,
          depthWrite: false,
        }),
      );
      led.position.copy(gate(x - 0.15, 1.8, z));
      led.quaternion.copy(q);
      set.scene.add(led);
    }
  }
  set.sign(ribbon(teams[idx].name, teams[idx].color), gate(-4.65, 4, 0), 6, 0.76, q);
}

// Each row is elliptical. Leave a real gap for the tunnel rather than
// drawing the arch over the spectators. The upper bank bridges the opening.
function bowl(set: Kit, radius: number) {
  const { rand, put } = set;
  const point = (a: number, r: number, h: number) =>
    new V(Math.sin(a) * (radius + r), h, Math.cos(a) * (11.9 + r));
  const tau = Math.PI * 2;
  const flashes: T.Vector3[] = [];
  const lamps: T.Vector3[] = [];
  const rail = teams.map((team) => ribbon("ARCADE", team.color));
  for (let row = 0; row < 15; row++) {
    const upper = row >= 7;
    const r = row * 1.02 + (upper ? 1 : 0);
    const base = row * 0.69 + (upper ? 1.55 : 0);
    const sectors = 16,
      count = sectors * (6 + Math.floor(row * 0.38));
    for (let j = 0; j < count; j++) {
      const aisle = j % (count / sectors) === 0;
      const a = (tau * (j + (aisle ? 0 : 0.32 + 0.34 * (row % 2)))) / count;
      const p = point(a, r, base);
      if (!upper && Math.abs(p.z) < 3.12) continue;
      const yaw = a + Math.PI,
        q = rotation(yaw),
        tint = Number(p.x > 0);
      const segment = (tau * (radius + r)) / count;
      put("box", 0x252126, p.clone().setY(base - 0.5), segment * 1.03, 1.04, 1.38, q);
      if (row === 7) {
        put("box", black, point(a, r - 0.38, base - 1.06), segment * 1.06, 2.4, 1.3, q);
        put("box", colors[tint], point(a, r - 1.07, base - 0.11), segment, 0.083, 0.12, q);
      }
      if (row === 7 || row === 14) {
        const y = row === 7 ? base - 0.96 : base + 1.62;
        const dr = row === 7 ? -1.16 : 0.6;
        put("box", 0x937969, point(a, r + dr, y), segment * 1.1, 0.12, 0.13, q);
        put("box", 0xffcb83, point(a, r + dr - 0.06, y + 0.07), segment * 1.04, 0.042, 0.11, q);
        if (j % 2 === 0) lamps.push(point(a, r + dr - 0.19, y + 0.09));
      }
      if (aisle) {
        const step = point(a, r - 0.68, base + 0.02);
        lamps.push(step);
        if (row !== 6 && row !== 14) {
          const next = point(a, r + 0.94, base + 1.48);
          const foot = point(a, r - 0.03, base + 0.81);
          set.beam(p, foot, 0.047, 0xb5a693);
          set.beam(foot, next, 0.061, 0xc2b299);
        }
        put("box", 0xa7957e, point(a, r - 0.33, base - 0.12), 0.85, 0.3, 0.57, q);
        put("box", 0xffdc92, point(a, r - 0.6, base - 0.06), 0.5, 0.045, 0.06, q);
        continue;
      }
      if (rand() < 0.036) continue;
      const team = colors[tint];
      const tone = [team, team, 0xeae0c9, 0xb86943, 0x8f7365, 0x4c4141][Math.floor(rand() * 6)];
      p.x += (rand() - 0.5) * 0.22;
      p.z += (rand() - 0.5) * 0.2;
      const size = 0.5 + rand() * 0.24;
      q.multiply(rotation((rand() - 0.5) * 0.5));
      q.multiply(new T.Quaternion().setFromAxisAngle(new V(0, 0, 1), (rand() - 0.5) * 0.3));
      const y = base + size * (1.28 + rand() * 0.34);
      const spot = (dx: number, dy: number, dz: number) =>
        new V(dx, dy, dz)
          .applyQuaternion(q)
          .add(p)
          .setY(y + dy);
      const pool = 0.5 + 0.5 * Math.cos(16 * a + row * 0.17);
      const brightness = (upper ? 0.21 + (row - 7) * 0.009 : 0.32 - row * 0.023) * (0.72 + 0.62 * pool);
      const darken = (color: number) => new T.Color(color).multiplyScalar(brightness).getHex();
      put("box", darken(tone), spot(0, -0.55, 0), 0.57, 0.72, 0.49, q);
      put(upper ? "box" : "soft", darken(tone), spot(0, 0, 0), size, 0.55, 0.53, q);
      put(upper ? "box" : "soft", 0x100e10, spot(0, 0, 0.252), size * 0.88, 0.34, 0.097, q);
      if (!upper || rand() < 0.55)
        for (const side of [-1, 1])
          put("box", upper ? 0x66504a : 0xae9a82, spot(side * 0.1, 0, 0.307), 0.06, 0.135, 0.025, q);
      if (rand() < 0.031) flashes.push(spot(0.37, 0.14, 0.44));
      if (rand() < 0.33) {
        const angle = (rand() - 0.5) * 0.95;
        for (const s of [-1, 1]) {
          const arm = q
            .clone()
            .multiply(new T.Quaternion().setFromAxisAngle(new V(0, 0, 1), -s * 0.43 + angle * 0.32));
          put("box", darken(tone), spot(s * 0.441, -0.14, 0), 0.14, 0.76, 0.21, arm);
        }
      }
    }
  }
  glow(set.scene, lamps, 1.1);
  glow(set.scene, flashes, 1.55);
  for (let i = 0; i < 24; i++) {
    const a = (tau * (i + 0.5)) / 24;
    const p = point(a, 6.46, 5.69);
    const sign = Number(p.x > 0);
    const angle = Math.atan2(Math.sin(a) * 19, Math.cos(a) * (radius + 7));
    set.sign(rail[sign], p, 4.65, 0.58, rotation(angle + Math.PI));
  }
  for (const s of [-1, 1]) tunnel(set, s, radius + 4);
}

function roof(scene: T.Scene, radius: number) {
  const bulbs: T.Vector3[] = [];
  const set = kit(scene);
  const point = (i: number, r: number, h: number) =>
    new V((radius + r) * Math.sin((i * Math.PI) / 16), h, (11.9 + r) * Math.cos((i * Math.PI) / 16));
  for (let i = 0; i < 32; i++) {
    for (const ring of [-5, 6, 15]) {
      const a = point(i, ring, 14),
        b = point(i + 1, ring, 14);
      set.beam(a, b, 0.14, 0x746662);
      set.beam(a.clone().setY(15), b.clone().setY(15), 0.14, steel);
      set.beam(a, b.clone().setY(15), 0.1, 0x625959);
      if (i % 2 === 0 && ring !== 15) {
        for (let k = 0; k < 5; k++) {
          const p = point(i + 0.2 + 0.15 * k, ring, 13.72);
          set.put("box", 0xffffed, p, 0.32, 0.34, 0.33);
          bulbs.push(p.clone().setY(13.5));
        }
      }
    }
    set.beam(point(i, -5, 14), point(i, 15, 14), 0.13, steel);
  }
  // A lower light rail follows the back of the upper deck.
  for (let i = 0; i < 32; i++) {
    const p = point(i, 14.9, 12.92),
      next = point(i + 1, 14.9, 12.92);
    set.beam(p, next, 0.135, 0xffddac);
    set.beam(p, point(i + 1, 14.9, 14), 0.12, 0xcac4b2);
    set.beam(p, point(i, 14.9, 14), 0.105, 0xcac4b2);
    for (let j = 0; j < 3; j++) {
      const lamp = point(i + j * 0.25, 14.55, 13.18);
      set.put("box", 0xffedca, lamp, 0.45, 0.2, 0.36);
      bulbs.push(lamp);
    }
  }
  set.finish();
  glow(scene, bulbs, 3.8);
}

export function buildVenue(scene: T.Scene, length: Length) {
  const set = kit(scene);
  const radius = length / 2 + 6;
  scene.background = new T.Color(0x161216);
  scene.fog = new T.Fog(0x21191b, 28, 64);
  scene.add(floor(length));
  set.put("box", 0x241f21, new V(0, -0.205, 0), radius * 3, 0.38, 34);
  sidelines(set, length / 2 + runoff);
  bowl(set, radius);
  set.finish(10);
  const rafters = new T.Scene();
  roof(rafters, radius);
  const canopy = new T.Group();
  canopy.add(...rafters.children.slice());
  scene.add(canopy);
  scene.traverse((o) => {
    if (o instanceof T.InstancedMesh) o.castShadow = o.receiveShadow = false;
  });
  const fill = new T.HemisphereLight(0xfff6eb, 0xf2b9a2, 1.31);
  const key = new T.DirectionalLight(0xfff6eb, 1.78);
  key.position.set(-5, 14, 5);
  const rim = new T.DirectionalLight(0xffe2c4, 1.2);
  rim.position.set(3, 6, -8);
  scene.add(fill, key, rim);
  return { roof: canopy, light: key };
}

function glow(scene: T.Scene, points: T.Vector3[], size: number) {
  const map = paint(64, 64, (c) => {
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, "#fff");
    g.addColorStop(0.08, "#fffae4ee");
    g.addColorStop(0.18, "#ffe8ba50");
    g.addColorStop(0.48, "#ffb36316");
    g.addColorStop(1, "#ff995500");
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 64);
  });
  scene.add(
    new T.Points(
      new T.BufferGeometry().setFromPoints(points),
      new T.PointsMaterial({ size, map, blending: T.AdditiveBlending, transparent: true, depthWrite: false }),
    ),
  );
}
