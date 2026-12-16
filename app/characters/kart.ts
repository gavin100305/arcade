import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

export const karts = {
  bolt: { name: "Bolt", number: "07", color: "#ffb800", style: "Sprint kart" },
  inferno: { name: "Inferno", number: "12", color: "#ff302e", style: "Muscle kart" },
};
export type KartId = keyof typeof karts;
export function isKart(key: string): key is KartId {
  return key === "bolt" || key === "inferno";
}

type XYZ = [number, number, number];
type DriverParts = {
  root: T.Group;
  athlete: T.Group;
  body: T.Group;
  head: T.Group;
  wheel: T.Group;
  accent: T.MeshStandardMaterial;
  numberMaterial: T.MeshBasicMaterial;
};

export function buildKart(id: KartId, driver: DriverParts) {
  const { root, athlete, head, body, wheel, accent, numberMaterial } = driver;
  const muscle = id === "inferno";
  const ink = new T.MeshStandardMaterial({ color: 0x232124, roughness: 0.51 });
  const rubber = new T.MeshStandardMaterial({ color: 0x28262a, roughness: 0.76 });
  const alloy = new T.MeshStandardMaterial({ color: 0x999693, metalness: 0.4, roughness: 0.32 });
  const porcelain = new T.MeshStandardMaterial({ color: 0xfff8eb, roughness: 0.34 });
  const lamp = new T.MeshBasicMaterial({ color: 0xfff6ce });
  const brake = new T.MeshBasicMaterial({ color: 0xff3020 });
  const trim = muscle ? ink : porcelain;
  const group = (parent: T.Object3D, name: string, pos: XYZ) => {
    const g = new T.Group();
    g.name = name;
    g.position.set(...pos);
    parent.add(g);
    return g;
  };
  const mesh = (parent: T.Object3D, geo: T.BufferGeometry, mat: T.Material, pos: XYZ) => {
    const part = new T.Mesh(geo, mat);
    part.position.set(...pos);
    part.castShadow = true;
    part.receiveShadow = true;
    parent.add(part);
    return part;
  };
  const box = (p: T.Object3D, m: T.Material, size: XYZ, pos: XYZ, r = 0.025) =>
    mesh(p, new RoundedBoxGeometry(...size, 2, r), m, pos);
  const disc = (p: T.Object3D, m: T.Material, r: number, depth: number, pos: XYZ, axis: "x" | "z" = "z") => {
    const d = mesh(p, new T.CylinderGeometry(r, r, depth, 32), m, pos);
    if (axis === "x") d.rotation.z = Math.PI / 2;
    else d.rotation.x = Math.PI / 2;
    return d;
  };
  const badge = (p: T.Object3D, pos: XYZ, width: number) => {
    const plate = box(p, porcelain, [width, width * 0.59, 0.032], pos, 0.015);
    const face = mesh(plate, new T.PlaneGeometry(width * 0.96, width * 0.54), numberMaterial, [0, 0, 0.018]);
    face.castShadow = false;
    return plate;
  };
  const chassis = group(root, "Chassis", [0, 0, 0]);
  chassis.add(athlete, wheel);
  athlete.position.set(0, 0.77, -0.39);
  wheel.position.set(0, 1.29, 0.13);
  wheel.scale.setScalar(0.76);
  wheel.rotation.order = "XYZ";
  wheel.rotation.x = 0.34;
  disc(wheel, ink, 0.144, 0.13, [0, 0, 0]);
  disc(wheel, accent, 0.099, 0.14, [0, 0, 0]);
  disc(chassis, alloy, 0.055, 0.585, [0, 1.045, 0.279]).rotation.x = 0.55;
  box(chassis, ink, [0.26, 0.51, 0.26], [0, 0.604, 0.421], 0.05);
  // Bucket seat, floor, rear motor and side impact pods.
  box(chassis, ink, [1.44, 0.15, 2.62], [0, 0.29, -0.01], 0.07);
  box(chassis, ink, [0.96, 0.18, 0.8], [0, 0.58, -0.39], 0.08);
  box(chassis, ink, [1.03, 1.03, 0.2], [0, 1.04, -0.72], 0.096).rotation.x = -0.1;
  box(chassis, accent, [0.84, 0.19, 0.13], [0, 1.46, -0.85], 0.06);
  box(chassis, ink, [1.32, 0.5, 0.62], [0, 0.58, -1.04], 0.09);
  for (const s of [-1, 1]) {
    box(chassis, accent, [0.41, 0.46, 1.07], [s * 0.71, 0.57, -0.065], 0.11);
    box(chassis, trim, [0.035, 0.12, 0.81], [s * 0.915, 0.59, -0.055], 0.016);
    box(chassis, ink, [0.24, 0.13, 0.95], [s * 0.89, 0.34, -0.045], 0.054);
    for (let i = 0; i < 3; i++)
      box(chassis, ink, [0.045, 0.2, 0.057], [s * 0.93, 0.62, -0.31 + i * 0.128], 0.018).rotation.x = -0.35;
    // Straps and helmet details follow the existing torso and head pivots.
    box(body, ink, [0.09, 0.42, 0.065], [s * 0.308, 0.162, 0.265], 0.03).rotation.z = -s * 0.15;
    box(body, alloy, [0.114, 0.084, 0.03], [s * 0.297, 0.094, 0.306], 0.012);
    // Wrap the racing stripes over the crown and down the curved rear shell.
    const path = [
      [0.254, 0.27],
      [0.14, 0.305],
      [-0.14, 0.305],
    ];
    for (let i = 1; i <= 12; i++) {
      const t = (i * Math.PI) / 24;
      path.push([-0.14 - 0.202 * Math.sin(t), 0.103 + 0.202 * Math.cos(t)]);
    }
    path.push([-0.342, -0.1]);
    const width = muscle ? 0.088 : 0.057,
      center = s * (muscle ? 0.102 : 0.058);
    const stripe = new T.BufferGeometry();
    const points = path.flatMap(([z, y]) => [center - width / 2, y, z, center + width / 2, y, z]);
    stripe.setAttribute("position", new T.Float32BufferAttribute(points, 3));
    stripe.setIndex(
      path.slice(1).flatMap((_, i) => [2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2]),
    );
    stripe.computeVertexNormals();
    mesh(head, stripe, trim, [0, 0, 0]);
    if (muscle) {
      box(head, ink, [0.133, 0.08, 0.31], [s * 0.382, 0.09, -0.24], 0.035).rotation.x = 0.36;
    } else {
      box(head, accent, [0.055, 0.127, 0.27], [s * 0.426, 0.085, -0.153], 0.025).rotation.x = 0.51;
    }
  }
  if (muscle) box(head, ink, [0.84, 0.055, 0.19], [0, 0.176, 0.328], 0.027).rotation.x = 0.13;
  // Independent steering knuckles and rolling axles keep rubber on the ground.
  const axles = [];
  for (const front of [true, false]) {
    const z = front ? 0.94 : -0.94;
    const radius = front ? 0.384 : 0.448;
    const half = front ? 0.172 : 0.209;
    const x = (muscle ? 1.07 : 0.994) + (front ? 0 : 0.04);
    disc(chassis, alloy, 0.06, 2 * x, [0, radius, z], "x");
    const profile = [
      [-half, 0.55],
      [-half, 0.84],
      [-half + 0.012, 0.92],
      [-half + 0.04, 0.98],
      [-half + 0.074, 1],
      [half - 0.074, 1],
      [half - 0.04, 0.98],
      [half - 0.012, 0.92],
      [half, 0.84],
      [half, 0.55],
      [-half, 0.55],
    ];
    const tire = new T.LatheGeometry(
      profile.map(([y, r]) => new T.Vector2(radius * r, y)),
      48,
    );
    for (const s of [-1, 1]) {
      const name = (front ? "Front" : "Rear") + (s < 0 ? "Right" : "Left");
      const pivot = group(root, name + "Knuckle", [s * x, radius, z]);
      const spin = group(pivot, name + "Wheel", [0, 0, 0]);
      axles.push({ pivot, spin, front, radius, side: s });
      mesh(spin, tire, rubber, [0, 0, 0]).rotation.z = Math.PI / 2;
      disc(spin, ink, radius * 0.6, half * 2, [0, 0, 0], "x");
      mesh(spin, new T.TorusGeometry(0.61 * radius, 0.017, 8, 40), muscle ? accent : porcelain, [
        s * half,
        0,
        0,
      ]).rotation.y = Math.PI / 2;
      const spokes = muscle ? 6 : 4;
      for (let i = 0; i < spokes; i++) {
        const angle = (i * Math.PI * 2) / spokes;
        box(
          spin,
          muscle ? alloy : accent,
          [0.043, 0.36 * radius, 0.06],
          [s * (half + 0.008), Math.cos(angle) * 0.37 * radius, Math.sin(angle) * 0.37 * radius],
          0.017,
        ).rotation.x = angle;
      }
      disc(spin, alloy, 0.099, 0.045, [s * (half + 0.038), 0, 0], "x");
      disc(spin, ink, 0.063, 0.053, [s * (half + 0.044), 0, 0], "x");
      box(spin, accent, [0.016, 0.045, 0.09], [s * (half + 0.073), 0, 0], 0.007);
    }
  }
  // Common rear crash bar, lamps, exhaust outlets and race identification.
  box(chassis, ink, [1.62, 0.18, 0.24], [0, 0.32, -1.4], 0.075);
  box(chassis, accent, [1.55, 0.25, 0.27], [0, 0.64, -1.32], 0.08);
  badge(chassis, [0, 0.61, -1.473], 0.405).rotation.y = Math.PI;
  for (const s of [-1, 1]) {
    box(chassis, ink, [0.42, 0.155, 0.056], [s * 0.5, 0.66, -1.46], 0.028);
    for (const offset of [-0.118, 0, 0.118])
      box(chassis, brake, [0.095, 0.088, 0.025], [s * 0.5 + offset, 0.66, -1.49], 0.012);
    for (const x of muscle ? [0.36, 0.56] : [0.47]) {
      disc(chassis, alloy, 0.094, 0.31, [s * x, 0.448, -1.401]);
      disc(chassis, ink, 0.071, 0.01, [s * x, 0.448, -1.56]);
    }
    box(chassis, ink, [0.065, 0.48, 0.16], [s * 0.45, 1.01, -1.17], 0.025).rotation.x = -0.25;
  }
  if (!muscle) {
    for (const s of [-1, 1])
      for (let i = 0; i < 4; i++)
        for (let j = 0; j < 2; j++) {
          box(
            chassis,
            (i + j) % 2 === 0 ? ink : porcelain,
            [0.065, 0.057, 0.012],
            [s * (0.48 + 0.065 * i), 1.22 + 0.052 * j, -1.398],
            0.002,
          );
        }
  }
  box(
    chassis,
    muscle ? ink : accent,
    [muscle ? 2.13 : 1.85, 0.105, 0.37],
    [0, 1.233, -1.21],
    0.043,
  ).rotation.x = 0.1;
  for (const s of [-1, 1])
    box(
      chassis,
      muscle ? accent : ink,
      [0.071, 0.235, 0.44],
      [s * (muscle ? 1.04 : 0.91), 1.243, -1.21],
      0.031,
    );
  if (muscle) {
    // Wide grille, four inset lights, induction scoop and twin hood stripes.
    box(chassis, accent, [1.6, 0.58, 0.93], [0, 0.645, 1.086], 0.13);
    box(chassis, ink, [1.5, 0.33, 0.12], [0, 0.66, 1.534], 0.06);
    box(chassis, ink, [1.9, 0.14, 0.39], [0, 0.302, 1.5], 0.055);
    box(chassis, alloy, [1.7, 0.066, 0.12], [0, 0.419, 1.62], 0.032);
    for (const s of [-1, 1]) {
      box(chassis, ink, [0.142, 0.019, 0.73], [s * 0.195, 0.938, 1.093], 0.009);
      for (const x of [0.435, 0.665]) {
        disc(chassis, alloy, 0.112, 0.077, [s * x, 0.68, 1.58]);
        disc(chassis, lamp, 0.084, 0.08, [s * x, 0.68, 1.59]);
      }
      box(chassis, accent, [0.125, 0.14, 0.38], [s * 0.83, 0.38, 1.5], 0.04);
    }
    for (let i = 0; i < 3; i++) box(chassis, alloy, [0.62, 0.018, 0.035], [0, 0.59 + i * 0.077, 1.59], 0.007);
    box(chassis, ink, [0.54, 0.14, 0.41], [0, 0.982, 0.84], 0.045);
    box(chassis, alloy, [0.42, 0.07, 0.037], [0, 0.984, 1.047], 0.015);
    badge(chassis, [0, 0.663, 1.622], 0.4);
  } else {
    // Narrow downhill nose, layered front wing and a white centre stripe.
    box(chassis, accent, [0.86, 0.38, 1.11], [0, 0.656, 0.942], 0.16).rotation.x = 0.27;
    box(chassis, trim, [0.184, 0.025, 0.58], [0, 0.884, 0.87], 0.012).rotation.x = 0.27;
    box(chassis, ink, [1.88, 0.135, 0.39], [0, 0.259, 1.462], 0.06);
    box(chassis, accent, [1.79, 0.14, 0.334], [0, 0.372, 1.445], 0.06);
    for (const s of [-1, 1]) {
      box(chassis, ink, [0.092, 0.264, 0.48], [s * 0.92, 0.375, 1.446], 0.034);
      box(chassis, porcelain, [0.355, 0.049, 0.21], [s * 0.609, 0.46, 1.425], 0.024).rotation.x = 0.12;
      box(chassis, ink, [0.204, 0.165, 0.47], [s * 0.482, 0.51, 1.1], 0.071);
      box(chassis, lamp, [0.145, 0.08, 0.028], [s * 0.482, 0.52, 1.33], 0.014);
    }
    badge(chassis, [0, 0.803, 1.293], 0.43).rotation.x = 0.27 - Math.PI / 2;
  }
  return { chassis, axles };
}
