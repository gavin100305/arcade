import type { puddles } from "./puddles";
import { asphaltFinish } from "./race-finish";
import { slots } from "./start";
import * as T from "three";
import { circuit, frame, length, samples, halfWidthAt } from "./circuit";
import { basis, paint, red, white, ink, yellow, blue, type Kit } from "./kit";

export function road({ scene, rand, put, beam, sign }: Kit, rainClock: T.IUniform<number> = { value: 0 }, water?: ReturnType<typeof puddles>) {
  const headlights = new T.Vector4(0, 0, 0, 0);
  const city = circuit === "city";
  const ember = circuit === "canyon";
  const pass = circuit === "kitsune";
  const asphalt = paint(1024, 1024, (c) => {
    c.fillStyle = city ? "#434752" : ember ? "#503643" : pass ? "#39365c" : "#474b70";
    c.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 92000; i++) {
      c.fillStyle = rand() > 0.5 ? "#ffffff12" : "#10152420";
      c.fillRect(rand() * 1024, rand() * 1024, 2, 2);
    }
    for (const x of [115, 210, 380, 468, 560, 640, 824, 913]) {
      const g = c.createLinearGradient(x - 40, 0, x + 40, 0);
      g.addColorStop(0, "#11182700");
      g.addColorStop(0.5, "#11182726");
      g.addColorStop(1, "#11182700");
      c.fillStyle = g;
      c.fillRect(x - 40, 0, 80, 1024);
    }
    if (city) {
      c.fillStyle = "#f6b538";
      for (const x of [500, 516]) c.fillRect(x, 0, 8, 1024);
      c.fillStyle = "#f8f4e7";
      for (const x of [24, 992]) c.fillRect(x, 0, 8, 1024);
      for (const x of [252, 764])
        for (let y = 0; y < 1024; y += 512) c.fillRect(x, y, 8, 176);
      return;
    }
    for (const x of [0, 1024]) {
      c.fillStyle = "#242c42";
      c.fillRect(x - 40, 0, 80, 1024);
      c.fillStyle = pass ? "#ff6749" : "#ffbf25";
      c.fillRect(x - 18, 0, 36, 1024);
      c.fillStyle = "#fffde9";
      c.fillRect(x === 0 ? 40 : 974, 0, 10, 1024);
    }
    if (pass) {
      c.fillStyle = "#ffbd5b";
      for (const x of [502, 518]) c.fillRect(x, 0, 5, 1024);
    }
    // Baked contact shade beside the rails, with a warm painted centre.
    const edge = c.createLinearGradient(0, 0, 1024, 0);
    edge.addColorStop(0, "#17143380");
    edge.addColorStop(.12, "#17143300");
    edge.addColorStop(.88, "#17143300");
    edge.addColorStop(1, "#17143380");
    c.fillStyle = edge;
    c.fillRect(0, 0, 1024, 1024);
    // Give each circuit a distinct shoulder stripe, separate from boost lanes.
    for (const side of [0, 1]) {
      c.save();
      c.translate(side * 1024, 0);
      if (side) c.scale(-1, 1);
      c.fillStyle = pass ? "#da3768" : ember ? "#fc591d" : "#13c8c4";
      c.fillRect(0, 0, 59, 1024);
      c.fillStyle = pass ? "#ffe3ae" : ember ? "#ffcc49" : "#fff3bd";
      c.fillRect(56, 0, 7, 1024);
      for (let y = -128; y < 1024; y += 128) {
        c.beginPath();
        c.moveTo(0, y);
        c.lineTo(44, y + 45);
        c.lineTo(44, y + 72);
        c.lineTo(0, y + 27);
        c.fill();
      }
      c.restore();
    }
    if (pass) return;
    c.fillStyle = "#fff7daee";
    for (let x = 256; x < 1024; x += 256)
      for (let y = 0; y < 1024; y += 512) c.fillRect(x - 5, y + 164, 10, 169);
  });
  asphalt.wrapT = T.RepeatWrapping;
  // Subdivide tight corners to retain a rounded silhouette on the outside rail.
  // Keep the kerb paint anchored to metres, independent of the mesh density.
  const stripeCount = 2 * Math.round(length / 8);
  const rings = Array.from({ length: stripeCount * 2 }, (_, i) => frame((i * length) / (stripeCount * 2)));
  const sections = rings.flatMap((start, i) => {
    const next = rings[(i + 1) % rings.length];
    const steps = Math.max(1, Math.ceil(start.forward.angleTo(next.forward) / 0.025));
    return Array.from({ length: steps }, (_, j) => {
      const u = (i + j / steps) / rings.length;
      return { s: j === 0 ? start : frame(u * length), u, stripe: Math.floor(i / 2) };
    });
  });
  sections.push({ s: rings[0], u: 1, stripe: stripeCount - 1 });
  function strip(
    a: number,
    h: number,
    b: number,
    k: number,
    color: number,
    alternate?: number,
    map?: T.Texture,
  ) {
    const xyz = [],
      uv = [],
      idx = [],
      colors = [],
      normals = [];
    const tint = new T.Color();
    const spans = map ? 8 : 1;

    // Matched vertex normals remove lighting seams even across a change of paint.
    for (let i = 0; i < sections.length; i++) {
      const { s, u, stripe } = sections[i];
      // Shrink the pavement only. Keep kerbs and guardrails full size.
      const inset = halfWidthAt(u * length) - 10;
      const left = a + Math.sign(a) * inset,
        right = b + Math.sign(b) * inset;
      const normal = s.up
        .clone()
        .multiplyScalar(b - a)
        .addScaledVector(s.right, h - k)
        .normalize();
      const split = alternate && i > 0 && sections[i - 1].stripe !== stripe;
      const base = xyz.length / 3;
      for (const at of split ? [stripe - 1, stripe] : [stripe]) {
        tint.set(alternate && at % 2 ? alternate : color);
        for (let j = 0; j <= spans; j++) {
          const t = j / spans;
          xyz.push(...s.at(left + (right - left) * t, h + (k - h) * t).toArray());
          normals.push(normal.x, normal.y, normal.z);
          uv.push(t, u * Math.round(length / 20));
          colors.push(tint.r, tint.g, tint.b);
        }
      }
      if (i > 0)
        for (let j = 0; j < spans; j++) {
          const t = base + j - spans - 1;
          idx.push(t, t + 1, base + j, t + 1, base + j + 1, base + j);
        }
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    g.setIndex(idx);
    g.setAttribute("normal", new T.Float32BufferAttribute(normals, 3));
    const mesh = new T.Mesh(
      g,
      new T.MeshStandardMaterial({ side: T.DoubleSide, vertexColors: true, map: map ?? null }),
    );
    if (map === asphalt) {
      if (water) mesh.layers.set(1); // Never sample the active mirror target.
      asphaltFinish(mesh.material, headlights, rainClock, water);
    }
    mesh.receiveShadow = true;
    mesh.castShadow = !map;
    scene.add(mesh);
  }
  const paving=city ? paint(512,1024,c=>{
    c.fillStyle="#4c5053";
    c.fillRect(0,0,512,1024);
    for(let row=0;row<32;row++){
      for(let x=-(row%2)*32;x<512;x+=64){
        const grey=135+Math.floor(rand()*15);
        c.fillStyle="rgb("+grey+","+(grey+1)+","+(grey+3)+")";
        c.fillRect(x+1,row*32+1,63,31);
        c.fillStyle="#fff3";
        c.fillRect(x+1,row*32+1,63,1);
      }
    }
    const shade=c.createLinearGradient(0,0,512,0);
    shade.addColorStop(0,"#20223033");
    shade.addColorStop(.4,"#20223000");
    shade.addColorStop(1,"#101321a8");
    c.fillStyle=shade;
    c.fillRect(0,0,512,1024);
  }) : undefined;
  if(paving) paving.wrapT=T.RepeatWrapping;
  strip(-10, 0, 10, 0, 0xffffff, undefined, asphalt);
  strip(11.6, -1.45, -11.6, -1.45, 0x344566);
  for (const side of [-1, 1]) {
    if (city) {
      strip(10 * side, 0, 10 * side, .21, 0x898a91);
      strip(10 * side, .21, 10.45 * side, .21, 0xd5cfc2);
      strip(10.45 * side, .21, 19 * side, .21, 0xffffff, undefined, paving);
      continue;
    }
    strip(10 * side, 0, 11.1 * side, 0.12, red, white);
    strip(
      11.1 * side,
      0.12,
      11.1 * side,
      1.16,
      ember ? ink : pass ? 0x44213c : 0xf4ecdb,
      ember ? 0xff9434 : pass ? 0xc52822 : 0x146799,
    );
    strip(11.1 * side, 1.16, 11.6 * side, 1.16, pass ? 0xffb936 : ember ? white : 0xffaf21);
    strip(11.6 * side, 1.16, 11.6 * side, -1.45, 0x33577f);
    strip(11.62 * side, 0.72, 11.62 * side, 1.1, yellow);
  }
  for (let d = 0; d < length; d += 30) {
    const f = frame(d),
      p = f.point;
    if (samples.some((s) => s.point.y < p.y - 6 && Math.hypot(s.point.x - p.x, s.point.z - p.z) < 24))
      continue;
    const width = halfWidthAt(d);
    put("box", 0x566987, f.at(0, -2), 2 * width + 1, 1.5, 3.8, basis(f));
    for (const side of [-1, 1]) {
      const top = f.at(side * (width - 3), -1.8);
      put("pole", 0xb5c4ce, top.clone().setY(top.y / 2 - 1), 3.1, top.y + 2, 3.1);
      put("pole", 0x43567a, top.clone().setY(1), 4, 3, 4);
    }
  }
  const chevron = paint(256, 128, (c) => {
    c.fillStyle = "#192339";
    c.fillRect(0, 0, 256, 128);
    c.fillStyle = "#ffcb1c";
    for (const x of [6, 88, 170]) {
      c.beginPath();
      c.moveTo(x, 9);
      c.lineTo(x + 43, 9);
      c.lineTo(x + 80, 64);
      c.lineTo(x + 43, 119);
      c.lineTo(x, 119);
      c.lineTo(x + 37, 64);
      c.fill();
    }
  });
  const brakingZones = city ? [] : ember
    ? [
        [466, 1],
        [1058, -1],
        [1314, 1],
        [2176, -1],
        [2433, -1],
        [3113, -1],
        [3461, 1],
        [3692, -1],
      ]
    : pass
      ? [
          [393, -1],
          [523, 1],
          [708, -1],
          [1897, 1],
          [2077, -1],
          [2893, -1],
          [3239, 1],
          [3648, 1],
        ]
      : [
          [241, -1],
          [1008, 1],
          [1351, 1],
          [2405, -1],
          [2754, 1],
        ];
  let previous = -Infinity;
  for (let d = 0; d < length; d += 3) {
    const f = frame(d),
      turn = f.right.dot(frame(d + 18).forward);
    if (Math.abs(turn) < 0.32 || d - previous < 21) continue;
    if (
      brakingZones.some(([apex]) =>
        (ember ? [50, 100, 150] : [50, 100]).some((m) => Math.abs(apex - m - d) < 16),
      )
    )
      continue;
    previous = d;
    const side = -Math.sign(turn),
      p = f.at(side * (halfWidthAt(d) + 1.65), 2.15);
    const q = basis(f).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), -side * 1.08));
    put("box", ink, p, 3.8, 1.9, 0.25, q);
    const face = p.clone().add(new T.Vector3(0, 0, 0.14).applyQuaternion(q));
    if (side > 0) q.multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), Math.PI));
    sign(chevron, face, 3.8, 1.9, q);
  }
  // Distance boards count down to the braking zone on the outside of each approach.
  for (const metres of ember ? [150, 100, 50] : [100, 50]) {
    const plate = paint(256, 160, (c) => {
      c.fillStyle = "#fcf6de";
      c.fillRect(0, 0, 256, 160);
      c.fillStyle = "#18233a";
      c.font = "900 110px Arial Black, sans-serif";
      c.textAlign = "center";
      c.fillText(String(metres), 128, 121);
    });
    for (const [apex, side] of brakingZones) {
      const f = frame(apex - metres);
      const edge = halfWidthAt(apex - metres);
      const back = f.at(side * (edge + 2.9), 2.95);
      put("box", ink, back, 3.7, 2.45, 0.27, basis(f));
      sign(plate, back.clone().addScaledVector(f.forward, -0.15), 3.45, 2.2, basis(f));
      beam(f.at(side * (edge + 1.4), 0.8), back, 0.28, ink);
    }
  }
  const finish = frame(0);
  for (let x = 0; x < 24; x++)
    for (let z = 0; z < 3; z++)
      put(
        "box",
        (x + z) % 2 ? ink : white,
        finish.at((x - 11.5) * 0.78, 0.025).addScaledVector(finish.forward, (z - 1) * 0.78),
        0.78,
        0.045,
        0.78,
        basis(finish),
      );
  for (const { d, x } of slots) {
    const f = frame(d + 2.45);
    put("box", white, f.at(x, 0.025), 3, 0.04, 0.19, basis(f));
    for (const s of [-1, 1])
      put(
        "box",
        white,
        f.at(x + s * 1.42, 0.024).addScaledVector(f.forward, -0.65),
        0.16,
        0.04,
        1.4,
        basis(f),
      );
  }
  // Cable stays flank the elevated central crossing.
  for (const d of circuit !== "keys" ? [] : [1570, 1688]) {
    const f = frame(d);
    for (const side of [-1, 1]) {
      const p = f.at(side * 13);
      const top = p.clone().setY(p.y + 39);
      beam(p.clone().setY(-2), top, 3.2, red);
      put("pole", white, top.clone().setY(top.y - 2), 3.3, 2, 3.3);
      for (const dir of [-1, 1])
        for (let j = 1; j <= 5; j++)
          beam(top.clone().setY(top.y - j * 2), frame(d + dir * (13 + 8 * j)).at(side * 12), 0.3, white);
    }
    beam(f.at(-13, 30), f.at(13, 30), 2.7, red);
  }
  for (const d of city ? [] : ember ? [330, 702, 1430, 1630, 2550, 2980] : [400, 960, 1340, 1860, 2270, 2740]) {
    const f = frame(d);
    for (const side of [-1, 1]) {
      const p = f.at(side * 12);
      beam(p, f.at(side * 12, 9), 0.24, ink);
      put("box", side === 1 ? yellow : blue, f.at(side * 12, 7), 2.4, 4, 0.15, basis(f));
    }
  }
  // Distance along the surface keeps the beams on banked roads and off
  // unrelated sections of track directly above or below the driver.
  return (d?: number, lateral = 0, heading = 0) => {
    if (d === undefined) headlights.w = 0;
    else headlights.set(d, lateral, heading, halfWidthAt(d));
  };
}
