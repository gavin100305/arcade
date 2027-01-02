import { panel } from "./coachwork";
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

export const karts = {
  ghost: { name: "Ghost", number: "09", color: "#e3faff", style: "Aero kart" },
  diesel: { name: "Diesel", number: "44", color: "#24a58b", style: "Dune buggy" },
  carbon: { name: "Carbon", number: "01", color: "#292643", style: "Track kart" },
  copper: { name: "Copper", number: "63", color: "#e66b38", style: "Roadster" },
  bolt: { name: "Bolt", number: "07", color: "#ffc51c", style: "Turbine racer" },
  inferno: { name: "Inferno", number: "12", color: "#ff2849", style: "Muscle kart" },
};
export type KartId = keyof typeof karts;
export function isKart(key: string): key is KartId {
  return Object.hasOwn(karts, key);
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
  accent.metalness = 0.19;
  accent.roughness = 0.26;
  const livery = new T.MeshStandardMaterial({
    color: { bolt: 0x283373, inferno: 0xffdec0, carbon: 0xc1ff38, ghost: 0x00b8eb, diesel: 0xffbc41, copper: 0x5b2434 }[id],
    roughness: 0.32,
  });
  const ink = new T.MeshStandardMaterial({ color: 0x232124, roughness: 0.51 });
  const rubber = new T.MeshStandardMaterial({ color: 0x181724, roughness: 0.76 });
  const alloy = new T.MeshStandardMaterial({ color: 0x999693, metalness: 0.4, roughness: 0.32 });
  const porcelain = new T.MeshStandardMaterial({ color: 0xfff8eb, roughness: 0.34 });
  const lamp = new T.MeshBasicMaterial({ color: 0xfff6ce });
  const brake = new T.MeshBasicMaterial({ color: 0xe21d29 });

  const honey = new T.MeshStandardMaterial({ color: 0xffb414, roughness: 0.35 });
  const leather = new T.MeshStandardMaterial({ color: 0x623d2b, roughness: 0.65 });

  const buggy = id === "diesel";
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
  box(body, ink, [0.46, 0.18, 0.4], [0, 0.411, 0], 0.08);
  athlete.position.set(0, 0.77, -0.39);
  wheel.position.set(0, 1.29, 0.13);
  wheel.scale.setScalar(0.76);
  wheel.rotation.order = "XYZ";
  wheel.rotation.x = 0.34;
  disc(wheel, ink, 0.144, 0.13, [0, 0, 0]);
  disc(wheel, accent, 0.099, 0.14, [0, 0, 0]);
  // The upper shaft shares the hub axis. Steering rotates around local Z,
  // so the joint stays fixed while the wheel and its collar turn.
  const reach = 0.28;
  disc(wheel, alloy, 0.073, reach, [0, 0, reach / 2]).name = "HubShaft";
  disc(wheel, ink, 0.114, 0.083, [0, 0, 0.105]);
  disc(wheel, livery, 0.117, 0.031, [0, 0, 0.141]);
  wheel.updateMatrix();
  const joint = new T.Vector3(0, 0, reach).applyMatrix4(wheel.matrix);
  const rack = new T.Vector3(0, 0.68, 0.52);
  const axis = rack.clone().sub(joint);
  const column = group(chassis, "SteeringColumn", joint.toArray());
  column.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), axis.clone().normalize());
  mesh(column, new T.SphereGeometry(0.076, 16, 10), ink, [0, 0, 0]);
  disc(column, alloy, 0.037, 0.16, [0, 0, 0], "x");
  mesh(column, new T.CylinderGeometry(0.049, 0.055, axis.length(), 16), alloy, [0, axis.length() / 2, 0]).name = "LowerShaft";
  box(chassis, ink, [0.26, 0.55, 0.26], rack.toArray(), 0.05).name = "Rack";
  const roundel = (parent: T.Object3D, pos: XYZ, radius: number) => {
    const rim = disc(parent, livery, radius, 0.026, pos);
    // Cylinder local +Y is the face normal.
    const face = mesh(rim, new T.CircleGeometry(radius * 0.89, 40), porcelain, [0, 0.015, 0]);
    face.rotation.x = -Math.PI / 2;
    mesh(face, new T.PlaneGeometry(radius * 1.96, radius * 1.1), numberMaterial, [0, 0, 0.003]);
    return rim;
  };
  // Bucket seat, floor, rear motor and side impact pods.
  box(chassis, ink, [1.44, 0.15, 2.62], [0, 0.29, -0.01], 0.07);
  box(chassis, ink, [0.96, 0.18, 0.8], [0, 0.58, -0.39], 0.08);
  box(chassis, ink, [1.03, 1.03, 0.2], [0, 1.04, -0.72], 0.096).rotation.x = -0.1;
  box(chassis, accent, [0.84, 0.19, 0.13], [0, 1.46, -0.85], 0.06);
  box(chassis, ink, [1.32, 0.5, 0.62], [0, 0.58, -1.04], 0.09);
  for (const s of [-1, 1]) {
    if (id === "bolt") {
      // Enamel lightning inlaid in a navy side fairing.
      mesh(chassis, panel([
        [-0.68, s * 0.62, 0.19, 0.4, 0.8], [-0.4, s * 0.75, 0.29, 0.28, 0.94],
        [0.26, s * 0.75, 0.29, 0.28, 0.83], [0.55, s * 0.6, 0.16, 0.36, 0.64],
      ], 0.35), livery, [0, 0, 0]);
      const flash = new T.Shape();
      flash.moveTo(-0.41, 0.48);
      flash.lineTo(-0.04, 0.72);
      flash.lineTo(-0.065, 0.62);
      flash.lineTo(0.29, 0.78);
      flash.lineTo(-0.11, 0.48);
      flash.lineTo(-0.08, 0.58);
      flash.closePath();
      const insignia = new T.ShapeGeometry(flash);
      const emblem = mesh(chassis, insignia, accent, [s * 1.046, 0, 0]);
      emblem.rotation.y = s * Math.PI / 2;
      emblem.scale.x = -s;
      box(chassis, porcelain, [0.12, 0.05, 0.82], [s * 0.99, 0.36, -0.065], 0.025);
    } else if (buggy) {
      // A tubular side cage with a diagonal brace and a skid rail.
      box(chassis, accent, [0.44, 0.44, 1.2], [s * 0.65, 0.59, -0.07], 0.08);
      const rail = new T.CatmullRomCurve3([
        new T.Vector3(s * 0.62, 1.21, -0.94), new T.Vector3(s * 0.98, 0.84, -0.38),
        new T.Vector3(s * 1, 0.71, 0.26), new T.Vector3(s * 0.64, 0.56, 0.73),
      ]);
      mesh(chassis, new T.TubeGeometry(rail, 18, 0.052, 8), livery, [0, 0, 0]);
      box(chassis, ink, [0.26, 0.14, 1.12], [s * 0.925, 0.31, 0], 0.058);
      box(chassis, livery, [0.08, 0.083, 0.79], [s * 0.987, 0.57, 0], 0.04).rotation.x = 0.59;
    } else if (id === "copper") {
      // A wood sill and exposed twin headers run underneath the cream door.
      box(chassis, porcelain, [0.35, 0.55, 1.26], [s * 0.626, 0.602, -0.03], 0.16);
      box(chassis, leather, [0.4, 0.077, 1.04], [s * 0.827, 0.296, 0], 0.036);
      for (const y of [0.414, 0.55]) {
        const header = new T.CatmullRomCurve3([
          new T.Vector3(s * 0.897, y, -0.455), new T.Vector3(s * 0.897, y, 0.27),
          new T.Vector3(s * 0.813, y, 0.423), new T.Vector3(s * 0.548, y, 0.48),
        ], false, "catmullrom", 0.26);
        mesh(chassis, new T.TubeGeometry(header, 20, 0.062, 10), alloy, [0, 0, 0]);
        disc(chassis, ink, 0.047, 0.013, [s * 0.897, y, -0.456]);
        for (const z of [-0.3, 0.19]) disc(chassis, leather, 0.073, 0.047, [s * 0.897, y, z]);
      }
      roundel(chassis, [s * 0.809, 0.706, 0], 0.166).rotation.set(Math.PI / 2, s * Math.PI / 2, 0, "YXZ");
    } else if (id === "ghost") {
      // A single flowing pontoon bridges the front and rear wheel covers.
      mesh(chassis, panel([
        [-0.78, s * 0.74, 0.25, 0.58, 1.06], [-0.41, s * 0.84, 0.38, 0.32, 1.02],
        [0.08, s * 0.78, 0.34, 0.26, 0.75], [0.42, s * 0.8, 0.35, 0.3, 0.79],
        [0.74, s * 0.68, 0.26, 0.49, 0.95],
      ], 0.87), accent, [0, 0, 0]);
      mesh(chassis, panel([
        [-0.51, s * 1.086, 0.093, 0.45, 0.78], [-0.35, s * 1.14, 0.105, 0.38, 0.65],
        [0.08, s * 1.06, 0.076, 0.33, 0.42], [0.46, s * 1.054, 0.059, 0.42, 0.44],
      ]), livery, [0, 0, 0]);
    } else if (muscle) {
      box(chassis, accent, [0.58, 0.59, 1.23], [s * 0.79, 0.59, 0], 0.13);
      box(chassis, ink, [0.18, 0.113, 1.07], [s * 1.018, 0.32, 0], 0.042);
      box(chassis, livery, [0.019, 0.091, 0.98], [s * 1.08, 0.483, 0], 0.008);
      for (let i = 0; i < 3; i++)
        box(chassis, ink, [0.056, 0.2, 0.057], [s * 1.08, 0.67, 0.1 + i * 0.103], 0.023).rotation.x = 0.38;
    } else {
      // Carbon's undercut sidepod feeds the floor tunnels.
      mesh(chassis, panel([
        [-0.74, s * 0.59, 0.14, 0.41, 0.88],
        [-0.49, s * 0.73, 0.28, 0.32, 0.94],
        [-0.31, s * 0.75, 0.31, 0.29, 0.89],
        [0.12, s * 0.648, 0.26, 0.29, 0.76],
        [0.39, s * 0.67, 0.21, 0.32, 0.72],
        [0.65, s * 0.54, 0.14, 0.4, 0.64],
      ]), accent, [0, 0, 0]);
      mesh(chassis, panel([
        [-0.51, s * 0.94, 0.06, 0.39, 0.76],
        [-0.32, s * 1.01, 0.065, 0.4, 0.77],
        [0.05, s * 0.878, 0.06, 0.42, 0.57],
        [0.35, s * 0.86, 0.03, 0.43, 0.46],
      ]), ink, [0, 0, 0]);
      box(chassis, ink, [0.37, 0.105, 1.08], [s * 0.88, 0.294, -0.04], 0.047);
      box(chassis, livery, [0.09, 0.06, 1.05], [s * 1.024, 0.34, -0.04], 0.028);
      for (let i = 0; i < 3; i++)
        box(chassis, livery, [0.038, 0.21 - i * 0.042, 0.052], [s * (1.067 - 0.018 * i), 0.565, -0.35 + i * 0.113], 0.014).rotation.x = -0.49;
    }
    // Straps and helmet details follow the existing torso and head pivots.
    box(body, ink, [0.09, 0.42, 0.065], [s * 0.308, 0.162, 0.265], 0.03).rotation.z = -s * 0.15;
    box(body, alloy, [0.114, 0.084, 0.03], [s * 0.297, 0.094, 0.306], 0.012);
    if (id === "copper" || buggy) continue;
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
    mesh(head, stripe, livery, [0, 0, 0]);
    if (muscle) {
      box(head, ink, [0.133, 0.08, 0.31], [s * 0.382, 0.09, -0.24], 0.035).rotation.x = 0.36;
    } else if (id === "bolt") {
      box(head, accent, [0.055, 0.127, 0.27], [s * 0.426, 0.085, -0.153], 0.025).rotation.x = 0.51;
    }
  }
  if (muscle) box(head, ink, [0.84, 0.055, 0.19], [0, 0.176, 0.328], 0.027).rotation.x = 0.13;
  // Independent steering knuckles and rolling axles keep rubber on the ground.
  const axles = [];
  for (const front of [true, false]) {
    const z = front ? 0.94 : -0.94;
    const radius = buggy ? (front ? 0.44 : 0.472) : front ? 0.384 : 0.448;
    const half = buggy ? 0.215 : id === "copper" ? 0.146 : front ? 0.172 : 0.209;
    const x = (buggy ? 1.135 : muscle ? 1.07 : 0.994) + (front ? 0 : 0.04);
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
      const pivot = group(root, name + "Knuckle", [s * x, radius + (buggy ? 0.014 : 0), z]);
      const spin = group(pivot, name + "Wheel", [0, 0, 0]);
      axles.push({ pivot, spin, front, radius, side: s });
      mesh(spin, tire, rubber, [0, 0, 0]).rotation.z = Math.PI / 2;
      disc(spin, ink, radius * 0.6, half * 2, [0, 0, 0], "x");
      mesh(
        spin,
        new T.TorusGeometry(0.61 * radius, 0.017, 8, 40),
        livery,
        [s * half, 0, 0],
      ).rotation.y = Math.PI / 2;
      if (buggy) {
        // All tread blocks turn together. Keep them in one mesh per tyre.
        const blocks = Array.from({ length: 20 }, (_, i) =>
          new T.BoxGeometry(0.38, 0.045, 0.105).translate(0, radius - 0.01, 0).rotateX((i * Math.PI) / 10),
        );
        mesh(spin, mergeGeometries(blocks), rubber, [0, 0, 0]);
        blocks.forEach((block) => block.dispose());
      }
      if (id === "ghost" || id === "copper") {
        disc(
          spin,
          id === "ghost" ? accent : porcelain,
          0.58 * radius,
          0.045,
          [s * (half + 0.015), 0, 0],
          "x",
        );
        disc(spin, id === "ghost" ? ink : alloy, 0.37 * radius, 0.05, [s * (half + 0.025), 0, 0], "x");
      }
      const spokes = { bolt: 7, inferno: 6, diesel: 5, ghost: 0, carbon: 8, copper: 0 }[id];
      for (let i = 0; i < spokes; i++) {
        const angle = (i * Math.PI * 2) / spokes;
        box(
          spin,
          muscle || id === "carbon" ? alloy : id === "bolt" ? porcelain : livery,
          [0.043, 0.36 * radius, 0.085],
          [s * (half + 0.008), Math.cos(angle) * 0.37 * radius, Math.sin(angle) * 0.37 * radius],
          0.017,
        ).rotation.x = angle + s * 0.29;
      }
      disc(spin, alloy, 0.099, 0.045, [s * (half + 0.038), 0, 0], "x");
      disc(spin, ink, 0.063, 0.053, [s * (half + 0.044), 0, 0], "x");
      box(spin, id === "ghost" ? honey : accent, [0.016, 0.045, 0.09], [s * (half + 0.073), 0, 0], 0.007);
    }
  }
  // Rear deck flows into the seat. Leave clearance below it for the exhausts.
  const aero = id === "ghost";
  const classic = id === "copper";
  const formula = id === "carbon";
  const span = muscle || aero ? 1.12 : classic ? 0.68 : 0.81;
  mesh(chassis, panel([
    [-1.53, 0, span * 0.91, 0.51, 0.79],
    [-1.46, 0, span, 0.47, 0.88],
    [-1.32, 0, 0.8, 0.49, 0.93],
    [-0.94, 0, 0.73, 0.58, classic ? 0.86 : 1.04],
    [-0.71, 0, 0.58, 0.62, 1.12],
  ]), accent, [0, 0, 0]);
  box(chassis, ink, [span * 2, 0.12, 0.4], [0, 0.273, -1.4], 0.055);
  for (const x of [-0.23, 0, 0.23])
    box(chassis, ink, [0.034, 0.21, 0.36], [x, 0.31, -1.45], 0.013).rotation.x = -0.24;
  if (id === "bolt") {
    disc(chassis, livery, 0.22, 0.24, [0, 0.61, -1.5]);
    disc(chassis, ink, 0.173, 0.255, [0, 0.61, -1.5]);
    mesh(chassis, new T.TorusGeometry(0.127, 0.02, 8, 32), lamp, [0, 0.61, -1.63]);
  } else badge(chassis, [0, 0.64, -1.553], 0.405).rotation.y = Math.PI;
  for (const s of [-1, 1]) {
    if (classic || buggy) {
      for (const x of (classic ? [0.44] : [0.39, 0.61])) {
        disc(chassis, classic ? alloy : ink, 0.113, 0.09, [s * x, 0.65, -1.53]);
        disc(chassis, brake, 0.082, 0.085, [s * x, 0.65, -1.55]);
      }
    } else {
      const width = span * 0.91 - 0.27;
      const x = s * (0.26 + width / 2);
      box(chassis, ink, [width + 0.07, 0.195, 0.064], [x, 0.65, -1.54], 0.031);
      const count = muscle ? 3 : formula ? 2 : 1;
      for (let i = 0; i < count; i++) {
        const dx = width * ((i + 0.5) / count - 0.5);
        box(chassis, brake, [width / count - 0.034, muscle ? 0.135 : 0.053, 0.027],
          [x + s * dx, 0.65, -1.58], 0.013).rotation.z = aero ? s * 0.1 : 0;
      }
    }
    // Wrap the grand tourers' wheels in swept shoulders. The rally car gets
    // floating mudguards, leaving its tread and suspension exposed.
    if (aero || muscle || buggy) {
      for (const front of [true, false]) {
        const z = front ? 0.94 : -0.94;
        const x = s * ((buggy ? 1.135 : muscle ? 1.07 : 0.994) + (front ? 0 : 0.04));
        const h = buggy ? 1.09 : front ? 0.93 : 1.06;
        const w = buggy ? 0.255 : 0.34;
        mesh(chassis, panel([
          [-0.61, x * 0.91, w * 0.65, 0.44, h - 0.32],
          [-0.48, x, w, h - 0.28, h - 0.1],
          [-0.27, x, w, h - 0.09, h + 0.035],
          [0, x, w, h - 0.055, h + 0.075],
          [0.26, x, w, h - 0.09, h + 0.042],
          [0.47, x, w, h - 0.26, h - 0.09],
          [0.61, x * 0.91, w * 0.67, 0.41, h - 0.35],
        ], muscle ? 0.36 : 0.7), buggy ? ink : accent, [0, 0, z]);
        // A thin flash follows the wheel opening on both sides.
        mesh(chassis, panel([
          [-0.46, x, 0.016, h - 0.22, h - 0.15],
          [-0.27, x, 0.018, h - 0.075, h - 0.014],
          [0, x, 0.018, h - 0.035, h + 0.02],
          [0.26, x, 0.018, h - 0.07, h - 0.013],
          [0.46, x, 0.016, h - 0.22, h - 0.15],
        ]), livery, [s * (w - 0.009), 0, z]);
        if (front) {
          box(chassis, buggy ? livery : ink, [0.42, 0.14, 0.14], [x * 0.91, h - 0.38, 1.53], 0.063);
          box(chassis, lamp, [0.34, 0.055, 0.05], [x * 0.91, h - 0.37, 1.59], 0.024);
        }
      }
    }
    for (const x of muscle ? [0.36, 0.56] : id === "bolt" ? [] : [0.47]) {
      disc(chassis, alloy, 0.094, 0.31, [s * x, 0.448, -1.401]);
      disc(chassis, ink, 0.071, 0.01, [s * x, 0.448, -1.56]);
    }
    if (id === "bolt" || formula) {
      mesh(chassis, panel([
        [-1.48, s * 0.68, 0.065, 0.8, 0.86],
        [-1.25, s * 0.62, 0.088, 0.87, 1.02],
        [-0.85, s * 0.54, 0.074, 0.99, 1.35],
        [-0.74, s * 0.51, 0.044, 1, 1.4],
      ]), livery, [0, 0, 0]);
    }
    if (id === "bolt" || id === "carbon")
      box(chassis, ink, [0.065, 0.48, 0.16], [s * 0.45, 1.01, -1.17], 0.025).rotation.x = -0.25;
  }
  if (aero) {
    box(chassis, accent, [1.95, 0.075, 0.28], [0, 1.29, -1.22], 0.037).rotation.x = 0.13;
    box(chassis, livery, [1.85, 0.044, 0.041], [0, 1.31, -1.36], 0.02);
  }
  let turbine: T.Group | undefined;
  if (!muscle && id !== "bolt") {
    const kit = {
      chassis,
      head,
      box,
      disc,
      mesh,
      badge,
      accent,
      alloy,
      ink,
      lamp,
      porcelain,
      honey,
      livery,
      leather,
    };
    const bodywork = { ghost: buildGhost, diesel: buildDiesel, carbon: buildCarbon, copper: buildCopper };
    bodywork[id](kit);
    return { chassis, axles, brake, turbine };
  }
  if (!muscle) {
    roundel(chassis, [0, 1.242, -1.417], 0.147).rotation.set(-Math.PI / 2, Math.PI, 0);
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
  if (muscle) {
    mesh(chassis, panel([
      [-1.55, 0, 1.18, 1.042, 1.13], [-1.41, 0, 1.16, 0.86, 1.026],
      [-1.24, 0, 1.08, 0.79, 0.92],
    ], 0.34), ink, [0, 0, 0]);
    for (const side of [-1, 1])
      box(chassis, livery, [0.142, 0.024, 0.47], [side * 0.195, 0.983, -1.181], 0.01).rotation.x = -0.237;
    // Wide grille, four inset lights, induction scoop and twin hood stripes.
    mesh(chassis, panel([
      [0.37, 0, 0.57, 0.38, 0.87], [0.62, 0, 0.78, 0.32, 0.94],
      [1.12, 0, 0.82, 0.32, 0.94], [1.46, 0, 0.91, 0.34, 0.92],
      [1.56, 0, 0.81, 0.41, 0.83],
    ], 0.38), accent, [0, 0, 0]);
    box(chassis, ink, [1.5, 0.33, 0.12], [0, 0.66, 1.534], 0.06);
    box(chassis, ink, [1.9, 0.14, 0.39], [0, 0.302, 1.5], 0.055);
    box(chassis, alloy, [1.7, 0.066, 0.12], [0, 0.419, 1.62], 0.032);
    for (const s of [-1, 1]) {
      box(chassis, livery, [0.142, 0.019, 0.73], [s * 0.195, 0.938, 1.093], 0.009);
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
    box(chassis, livery, [1.85, 0.105, 0.37], [0, 1.233, -1.21], 0.043).rotation.x = 0.1;
    for (const s of [-1, 1])
      box(chassis, accent, [0.071, 0.235, 0.44], [s * 0.91, 1.243, -1.21], 0.031);
    // Bolt borrows the annular intake and stub wings of an air racer.
    mesh(chassis, panel([
      [0.31, 0, 0.55, 0.32, 0.95], [0.59, 0, 0.64, 0.27, 1.09],
      [0.91, 0, 0.57, 0.26, 1.07], [1.24, 0, 0.46, 0.27, 1.02],
      [1.48, 0, 0.372, 0.28, 1.024],
    ], 0.91), accent, [0, 0, 0]);
    roundel(chassis, [0, 1.081, 0.91], 0.24).rotation.x = 0.1;
    const intake = group(chassis, "Turbine", [0, 0.652, 1.48]);
    turbine = intake;
    disc(intake, ink, 0.35, 0.078, [0, 0, 0]);
    mesh(intake, new T.TorusGeometry(0.33, 0.058, 12, 48), livery, [0, 0, 0.036]);
    mesh(intake, new T.TorusGeometry(0.294, 0.014, 8, 48), porcelain, [0, 0, 0.081]);
    const vanes = Array.from({ length: 12 }, (_, i) =>
      new T.BoxGeometry(0.046, 0.206, 0.026).rotateZ(-0.49).translate(0, 0.177, 0).rotateZ(i * Math.PI / 6),
    );
    mesh(intake, mergeGeometries(vanes), alloy, [0, 0, 0.057]);
    vanes.forEach(vane => vane.dispose());
    mesh(intake, new T.SphereGeometry(0.115, 24, 12), accent, [0, 0, 0.064]);
    for (const s of [-1, 1]) {
      mesh(chassis, panel([
        [1.17, s * 0.56, 0.18, 0.23, 0.39], [1.39, s * 0.68, 0.41, 0.225, 0.365],
        [1.53, s * 0.61, 0.39, 0.22, 0.305], [1.67, s * 0.4, 0.23, 0.22, 0.27],
      ]), livery, [0, 0, 0]);
      mesh(chassis, panel([
        [1.31, s * 1.015, 0.035, 0.28, 0.61], [1.4, s * 1.04, 0.054, 0.23, 0.55],
        [1.56, s * 0.965, 0.04, 0.22, 0.31],
      ]), accent, [0, 0, 0]);
      box(chassis, porcelain, [0.13, 0.03, 0.28], [s * 0.77, 0.34, 1.42], 0.014).rotation.x = 0.32;
      disc(chassis, livery, 0.114, 0.24, [s * 0.515, 0.479, 1.34]);
      disc(chassis, lamp, 0.084, 0.036, [s * 0.515, 0.479, 1.46]);
    }
  }
  return { chassis, axles, brake, turbine };
}

type Kit = {
  chassis: T.Group;
  head: T.Group;
  box: (p: T.Object3D, m: T.Material, size: XYZ, pos: XYZ, r?: number) => T.Mesh;
  disc: (p: T.Object3D, m: T.Material, r: number, depth: number, pos: XYZ, axis?: "x" | "z") => T.Mesh;
  mesh: (p: T.Object3D, geo: T.BufferGeometry, m: T.Material, pos: XYZ) => T.Mesh;
  badge: (p: T.Object3D, pos: XYZ, width: number) => T.Mesh;
  accent: T.Material;
  alloy: T.Material;
  ink: T.Material;
  lamp: T.Material;
  porcelain: T.Material;
  honey: T.Material;
  livery: T.Material;
  leather: T.Material;
};

function buildGhost({ head, chassis: c, box, disc, accent, ink, honey, lamp, alloy, badge }: Kit) {
  // Two floating fairings frame a recessed central intake.
  box(c, ink, [1.33, 0.32, 1.05], [0, 0.49, 1.03], 0.14);
  box(c, accent, [1.26, 0.29, 1.07], [0, 0.71, 1.019], 0.144).rotation.x = 0.26;
  box(c, alloy, [1.32, 0.065, 0.48], [0, 0.298, 1.41], 0.03);
  box(c, honey, [0.39, 0.041, 0.046], [0, 0.407, 1.55], 0.02);
  badge(c, [0, 0.821, 1.23], 0.4).rotation.x = 0.26 - Math.PI / 2;
  for (const s of [-1, 1]) {
    box(c, accent, [0.36, 0.29, 0.95], [s * 0.6, 0.45, 1.21], 0.14).rotation.y = -s * 0.12;
    box(c, ink, [0.41, 0.105, 0.116], [s * 0.425, 0.6, 1.55], 0.047).rotation.z = s * 0.14;
    box(c, lamp, [0.345, 0.044, 0.064], [s * 0.425, 0.611, 1.596], 0.02).rotation.z = s * 0.14;
    box(c, accent, [0.29, 0.68, 0.52], [s * 0.57, 1, -1.02], 0.12).rotation.x = -0.53;
    box(c, alloy, [0.11, 0.61, 0.32], [s * 0.581, 1.067, -1.21], 0.05).rotation.x = -0.53;
    box(c, honey, [0.14, 0.053, 0.23], [s * 0.58, 1.335, -1.23], 0.024);
    box(head, accent, [0.115, 0.13, 0.44], [s * 0.408, 0.052, -0.19], 0.055).rotation.x = 0.35;
    box(head, ink, [0.132, 0.053, 0.3], [s * 0.414, 0.064, -0.21], 0.022).rotation.x = 0.35;
    disc(head, honey, 0.068, 0.045, [s * 0.472, -0.015, 0], "x");
  }
  box(head, alloy, [0.78, 0.038, 0.16], [0, 0.155, 0.335], 0.018);
}

function buildDiesel({ head, chassis: c, box, disc, mesh, accent, ink, lamp, honey, alloy, badge }: Kit) {
  // The spare sits in a cradle against the rear hoop.
  box(c, ink, [0.66, 0.12, 0.43], [0, 0.941, -1.24], 0.05);
  mesh(c, new T.TorusGeometry(0.255, 0.104, 12, 36), ink, [0, 1.254, -1.26]);
  disc(c, honey, 0.165, 0.14, [0, 1.254, -1.26]);
  disc(c, ink, 0.113, 0.15, [0, 1.254, -1.26]);
  disc(c, alloy, 0.06, 0.168, [0, 1.254, -1.26]);
  // Tubular roll hoop and brush guard.
  function rail(points: XYZ[], radius: number) {
    const path = new T.CatmullRomCurve3(
      points.map((v) => new T.Vector3(...v)),
      false,
      "catmullrom",
      0.22,
    );
    mesh(c, new T.TubeGeometry(path, 40, radius, 10, false), ink, [0, 0, 0]);
  }
  rail(
    [
      [-0.65, 0.57, -0.89],
      [-0.65, 1.68, -0.94],
      [-0.48, 1.87, -0.96],
      [0.48, 1.87, -0.96],
      [0.65, 1.68, -0.94],
      [0.65, 0.57, -0.89],
    ],
    0.069,
  );
  for (const s of [-1, 1]) {
    box(c, ink, [0.11, 1.12, 0.11], [s * 0.61, 1.17, -1.105], 0.045).rotation.x = 0.44;
    box(c, accent, [0.164, 0.43, 0.15], [s * 0.753, 1.02, -1.09], 0.045);
    box(c, ink, [0.142, 0.157, 0.16], [s * 0.753, 1.303, -1.09], 0.03);
    box(c, alloy, [0.1, 0.84, 0.115], [s * 0.753, 0.716, -1.09], 0.04);
  }
  box(c, accent, [1.39, 0.55, 1.02], [0, 0.75, 1.03], 0.115);
  box(c, ink, [1.27, 0.35, 0.08], [0, 0.751, 1.53], 0.039);
  for (let i = -3; i <= 3; i++) box(c, alloy, [0.036, 0.264, 0.027], [i * 0.084, 0.752, 1.58], 0.013);
  box(c, ink, [1.74, 0.18, 0.25], [0, 0.403, 1.58], 0.061);
  rail(
    [
      [-0.665, 0.44, 1.669],
      [-0.665, 0.72, 1.669],
      [-0.55, 0.826, 1.669],
      [0.55, 0.826, 1.669],
      [0.665, 0.72, 1.669],
      [0.665, 0.44, 1.669],
    ],
    0.041,
  );
  badge(c, [0, 0.503, 1.72], 0.44);
  for (const s of [-1, 1]) {
    disc(c, alloy, 0.149, 0.094, [s * 0.465, 0.765, 1.561]);
    disc(c, lamp, 0.113, 0.1, [s * 0.465, 0.765, 1.58]);
    box(c, honey, [0.15, 0.07, 0.05], [s * 0.785, 0.405, 1.706], 0.02);
    box(c, ink, [0.13, 0.038, 0.6], [s * 0.43, 1.033, 0.97], 0.018);
    box(head, ink, [0.16, 0.2, 0.24], [s * 0.385, -0.059, -0.07], 0.06);
  }
  box(head, accent, [0.89, 0.069, 0.26], [0, 0.187, 0.304], 0.034).rotation.x = 0.09;
  box(head, ink, [0.62, 0.092, 0.183], [0, 0.307, 0.06], 0.042);
  for (const x of [-0.217, -0.072, 0.072, 0.217]) {
    disc(head, honey, 0.061, 0.047, [x, 0.324, 0.151]);
    disc(head, lamp, 0.042, 0.049, [x, 0.324, 0.158]);
  }
}

function buildCarbon({ head, chassis: c, box, mesh, accent, ink, livery, alloy, badge }: Kit) {
  // A tapered monocoque and twin stacked wings.
  const nose = panel([
    [0.28, 0, 0.47, 0.44, 0.93], [0.49, 0, 0.57, 0.33, 1.04],
    [0.78, 0, 0.39, 0.31, 0.92], [1.35, 0, 0.236, 0.26, 0.68],
    [1.67, 0, 0.14, 0.24, 0.49],
  ], 0.4);
  mesh(c, nose, accent, [0, 0, 0]);
  mesh(c, panel([
    [-1.4, 0, 0.022, 0.87, 1.15], [-0.98, 0, 0.061, 0.86, 1.63],
    [-0.86, 0, 0.065, 0.86, 1.64],
  ]), livery, [0, 0, 0]);
  // Carbon's cockpit guard wraps around the wheel, below the eye line.
  const guard = new T.CatmullRomCurve3([
    [-0.58, 1.02, -0.77], [-0.68, 1.29, -0.46], [-0.61, 1.43, 0.22],
    [0, 1.495, 0.49], [0.61, 1.43, 0.22], [0.68, 1.29, -0.46], [0.58, 1.02, -0.77],
  ].map(([x, y, z]) => new T.Vector3(x, y, z)));
  mesh(c, new T.TubeGeometry(guard, 44, 0.051, 10), ink, [0, 0, 0]);
  box(c, livery, [0.072, 0.53, 0.091], [0, 1.25, 0.574], 0.03).rotation.x = -0.34;
  box(c, livery, [0.104, 0.039, 1.12], [0, 0.82, 1.04], 0.018).rotation.x = 0.39;
  badge(c, [0, 0.736, 1.302], 0.36).rotation.x = 0.39 - Math.PI / 2;
  for (const s of [-1, 1]) {
    box(c, livery, [0.05, 0.235, 0.52], [s * 1.044, 0.321, 1.479], 0.02);
    box(c, ink, [0.13, 0.194, 0.14], [s * 0.345, 0.344, 1.43], 0.03);
    box(c, livery, [0.067, 0.34, 0.5], [s * 1.05, 1.258, -1.21], 0.029);
    box(c, alloy, [0.052, 0.088, 0.89], [s * 0.611, 0.552, 0.774], 0.019).rotation.y = s * 0.45;
    box(head, livery, [0.07, 0.056, 0.34], [s * 0.4, 0.082, -0.226], 0.024).rotation.x = 0.32;
  }
  for (const y of [0.233, 0.359]) {
    box(c, ink, [2.08, 0.055, 0.255], [0, y, 1.56 - (y - 0.23) * 1.3], 0.024).rotation.x = 0.18;
    box(c, livery, [2.08, 0.029, 0.042], [0, y - 0.007, 1.687 - (y - 0.23) * 1.3], 0.012);
  }
  for (const y of [1.165, 1.34]) box(c, accent, [2.1, 0.083, 0.39], [0, y, -1.21], 0.038).rotation.x = 0.17;
  box(c, livery, [2.07, 0.046, 0.035], [0, 1.366, -1.4], 0.015);
  box(head, livery, [0.74, 0.031, 0.064], [0, 0.153, 0.336], 0.015);
  box(head, ink, [0.22, 0.116, 0.394], [0, 0.298, -0.082], 0.052);
  box(head, livery, [0.144, 0.054, 0.027], [0, 0.316, 0.111], 0.013);
}

function buildCopper({
  head,
  chassis: c,
  box,
  disc,
  mesh,
  accent,
  ink,
  alloy,
  porcelain,
  leather,
  lamp,
  badge,
}: Kit) {
  // Brass-rimmed driving goggles, rounded bonnet and exposed headlamps.
  const brass = new T.MeshStandardMaterial({ color: 0xeab16d, metalness: 0.3, roughness: 0.33 });
  mesh(c, panel([
    [0.38, 0, 0.58, 0.38, 0.91], [0.64, 0, 0.608, 0.34, 1.055],
    [0.92, 0, 0.534, 0.35, 1.054], [1.44, 0, 0.421, 0.37, 1.014],
    [1.61, 0, 0.326, 0.39, 1.016],
  ], 0.72), accent, [0, 0, 0]);
  const belt = new T.TubeGeometry(
    new T.CatmullRomCurve3(
      [
        [-0.535, 0.65],
        [-0.518, 0.84],
        [-0.43, 0.984],
        [-0.25, 1.055],
        [0.25, 1.055],
        [0.43, 0.984],
        [0.518, 0.84],
        [0.535, 0.65],
      ].map(([x, y]) => new T.Vector3(x, y, 0)),
      false,
      "catmullrom",
      0.28,
    ),
    40,
    0.017,
    8,
    false,
  );
  mesh(c, belt, leather, [0, 0, 0.92]).scale.z = 2.45;
  box(c, brass, [0.61, 0.63, 0.102], [0, 0.71, 1.61], 0.049);
  box(c, ink, [0.526, 0.53, 0.08], [0, 0.717, 1.639], 0.04);
  for (let i = -3; i <= 3; i++) box(c, alloy, [0.022, 0.49, 0.016], [i * 0.071, 0.717, 1.68], 0.007);
  box(c, alloy, [1.78, 0.114, 0.135], [0, 0.351, 1.617], 0.053);
  badge(c, [0, 0.37, 1.707], 0.38);
  box(c, leather, [1.38, 0.36, 0.46], [0, 1.009, -1.105], 0.087);
  for (const s of [-1, 1]) {
    box(c, brass, [0.078, 0.37, 0.47], [s * 0.425, 1.009, -1.105], 0.034);
    disc(c, brass, 0.183, 0.215, [s * 0.593, 0.756, 1.341]);
    disc(c, lamp, 0.144, 0.061, [s * 0.593, 0.756, 1.44]);
    box(c, alloy, [0.065, 0.388, 0.078], [s * 0.594, 0.556, 1.323], 0.03);
    for (const z of [-0.94, 0.94]) {
      const arc = new T.TorusGeometry(z > 0 ? 0.47 : 0.53, 0.045, 8, 32, Math.PI * 0.8);
      const fender = mesh(c, arc, accent, [s * (z > 0 ? 0.994 : 1.034), z > 0 ? 0.384 : 0.448, z]);
      fender.rotation.set(0.31, Math.PI / 2, 0);
      fender.scale.z = 4.12;
    }
    disc(head, leather, 0.111, 0.064, [s * 0.411, -0.02, 0], "x");
    disc(head, brass, 0.056, 0.074, [s * 0.421, -0.02, 0], "x");
    disc(head, leather, 0.126, 0.1, [s * 0.14, 0.235, 0.234]).rotation.x = Math.PI / 2 - 0.52;
    disc(head, brass, 0.106, 0.092, [s * 0.14, 0.254, 0.263]).rotation.x = Math.PI / 2 - 0.52;
    disc(head, ink, 0.079, 0.093, [s * 0.14, 0.264, 0.277]).rotation.x = Math.PI / 2 - 0.52;
  }
  box(head, porcelain, [0.088, 0.034, 0.082], [0, 0.27, 0.294], 0.017);
}
