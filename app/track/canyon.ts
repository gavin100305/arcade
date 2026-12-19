import * as T from "three";
import { clearance, frame, length } from "./circuit";
import { basis, rotation, V, type Kit } from "./kit";
import { lanes, laneLength, laneWidth } from "./speed-lanes";

// Follow both bank and curvature. Flat decals can disappear into the road.
function speedPaint(scene: T.Scene) {
  const xyz: number[] = [],
    colors: number[] = [];
  for (const { d, x } of lanes) {
    const point = (u: number, v: number, h: number) => frame(d + v).at(x + u, h);
    function stripe(start: number, end: number, left: number, right: number, offset: number, tint: number) {
      const color = new T.Color(tint);
      const a = point(left, start, 0.055),
        b = point(right, start + offset, 0.055);
      const c = point(left, end, 0.055),
        e = point(right, end + offset, 0.055);
      for (const p of [a, b, c, c, b, e]) {
        xyz.push(p.x, p.y, p.z);
        colors.push(color.r, color.g, color.b);
      }
    }
    const edge = laneWidth / 2;
    for (let i = 0; i < laneLength; i += 2) {
      for (const side of [-1, 1]) stripe(i, i + 2, side * edge, side * (edge - 0.22), 0, 0x68fff4);
    }
    for (let i = 0; i < laneLength; i += 4) {
      for (const side of [-1, 1])
        stripe(i, i + 1.8, side * (edge - 0.42), 0, 1.7, i % 8 ? 0x00eede : 0xf1fffb);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  scene.add(new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })));
}

export function canyon({ scene, put, rand, beam }: Kit) {
  speedPaint(scene);
  put("box", 0xe7985b, new V(0, -6, 0), 3800, 10, 3800);
  // Eroded sandstone strata, with a darker base and a pale cap.
  function mesa(x: number, z: number, radius: number, height: number) {
    let y = -3;
    const yaw = rotation(rand() * Math.PI);
    for (const [portion, width, tint] of [
      [0.39, 1, 0x9f4033],
      [0.14, 0.81, 0xd15c35],
      [0.05, 0.76, 0xffb069],
      [0.29, 0.73, 0xc74c2a],
      [0.09, 0.69, 0xe47638],
      [0.04, 0.72, 0xffbe70],
    ]) {
      const h = portion * height;
      put("pole", tint, new V(x, y + h / 2, z), 2 * radius * width, h + 0.18, 1.68 * radius * width, yaw);
      y += h;
    }
  }
  for (let i = 0; i < 56; i++) {
    const a = i * 2.4,
      r = 715 + rand() * 330;
    mesa(Math.cos(a) * r, Math.sin(a) * r, 85 + rand() * 125, 70 + rand() * 185);
  }
  for (let i = 0; i < 175; i++) {
    const x = rand() * 1100 - 550,
      z = rand() * 840 - 420;
    const radius = Math.min(10 + rand() * 64, clearance(x, z) - 18);
    if (radius > 11) mesa(x, z, radius, 12 + rand() * radius * 1.6);
  }
  // Three natural spans. Keep a clear channel for the elevated chase camera.
  for (const d of [238, 1065, 2090]) {
    const f = frame(d);
    for (const side of [-1, 1]) {
      const p = f.at(side * 31);
      mesa(p.x, p.z, Math.min(18, clearance(p.x, p.z) - 12), p.y + 37);
      for (let i = 0; i < 5; i++) {
        const a = (i * Math.PI) / 8;
        put(
          "rock",
          i % 2 ? 0xce572e : 0xb8462b,
          f.at(side * 24 * Math.cos(a), 9 + 17 * Math.sin(a)),
          16,
          15,
          17,
          basis(f),
        );
      }
    }
  }
  for (let d = 0; d < length; d += 11) {
    const f = frame(d);
    for (const side of [-1, 1]) {
      const p = f.at(side * (19 + rand() * 11));
      if (clearance(p.x, p.z) < 18) continue;
      const h = p.y + rand() * 5 - 4;
      put("rock", rand() > 0.45 ? 0xe2763a : 0xb64b32, new V(p.x, -2, p.z), 13, 2 * h + 4, 13);
      if (rand() > 0.26) continue;
      const base = p.clone().setY(h - 1),
        green = 0x167766;
      const tip = base.clone().add(new V(0, 6 + rand() * 5, 0));
      beam(base, tip, 1.55, green);
      put("ball", green, tip, 1.55, 1.55, 1.55);
      for (const dir of [-1, 1]) {
        const joint = base.clone().add(new V(0, 2 + rand() * 2, 0));
        const elbow = joint.clone().addScaledVector(f.right, dir * 2);
        const end = elbow.clone().add(new V(0, 1 + rand() * 3, 0));
        beam(joint, elbow, 1, green);
        beam(elbow, end, 1, green);
        put("ball", green, elbow, 1, 1, 1);
        put("ball", green, end, 1, 1, 1);
      }
    }
  }
  // One draw call for the moving blades across the wind farm.
  const hubs: T.Vector3[] = [];
  for (const d of [44, 118, 182, 650, 760, 1500, 1580, 1660, 2570, 2640, 2710]) {
    const f = frame(d),
      p = f.at(d < 200 ? -49 : 51);
    if (clearance(p.x, p.z) < 38) continue;
    const top = p.clone().setY(p.y + 52);
    beam(p.clone().setY(-1), top, 2.6, 0xfff2d6);
    put("ball", 0xff6028, top, 5, 5, 5);
    hubs.push(top);
  }
  const blades = new T.InstancedMesh(
    new T.BoxGeometry(2.2, 25, 0.65),
    new T.MeshStandardMaterial({ color: 0xfff9de }),
    hubs.length * 3,
  );
  scene.add(blades);
  const rotor = new T.Object3D(),
    still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  function spin(t: number) {
    hubs.forEach((hub, i) => {
      for (let j = 0; j < 3; j++) {
        rotor.position.copy(hub);
        rotor.rotation.set(0, -1.1, t * 0.55 + i + (j * 2 * Math.PI) / 3, "YXZ");
        rotor.translateZ(2);
        rotor.translateY(12.5);
        rotor.updateMatrix();
        blades.setMatrixAt(3 * i + j, rotor.matrix);
      }
    });
    blades.instanceMatrix.needsUpdate = true;
  }
  spin(0);
  return (time: number) => {
    if (!still) spin(time);
  };
}
