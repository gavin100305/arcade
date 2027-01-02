import * as T from "three";
import { buildRobot } from "../characters/robot";
import { defaults, pose } from "../characters/pose";
import { bulbs } from "./marquee";
import { shadow } from "./stage";

// The asphalt, kerbs and both drivers share one arc-length parameterised loop.
// Leave the far straight low so the karts pass underneath the wordmark.
const circuit = new T.CatmullRomCurve3(
  [
    [-10.7, -1.5, 0],
    [-9, -0.16, 2.4],
    [-6.9, -1.35, 3.45],
    [-3.8, -2.96, 4],
    [0, -3.1, 4.1],
    [4, -2.96, 4],
    [8.5, -0.76, 2.8],
    [10.7, -1.8, 0],
    [9, -2.83, -2.6],
    [6, -3.11, -3.6],
    [0, -3.15, -3.9],
    [-6, -3.12, -3.6],
    [-9, -2.8, -2.6],
  ].map(([x, y, z]) => new T.Vector3(x, y, z)),
  true,
);
circuit.arcLengthDivisions = 600;
const length = circuit.getLength();
const up = new T.Vector3(0, 1, 0);
const segments = 384;

function sample(u: number) {
  const forward = circuit.getTangentAt(u);
  const side = new T.Vector3().crossVectors(up, forward).normalize();
  const normal = new T.Vector3().crossVectors(forward, side);
  return { center: circuit.getPointAt(u), side, normal, forward };
}

function road(parent: T.Group) {
  const path = Array.from({ length: segments + 1 }, (_, i) => sample(i / segments));
  const points: number[] = [],
    colors: number[] = [],
    faces: number[] = [];
  const paint = new T.Color();
  // Sweep a deck with a rounded yellow fascia and striped shoulders.
  function strip(a: number, b: number, h: number, k: number, color: (i: number) => number) {
    for (let i = 0; i < segments; i++) {
      const base = points.length / 3;
      paint.setHex(color(i));
      for (const { center, side, normal } of [path[i], path[i + 1]]) {
        points.push(
          ...center.clone().addScaledVector(side, a).addScaledVector(normal, h).toArray(),
          ...center.clone().addScaledVector(side, b).addScaledVector(normal, k).toArray(),
        );
        colors.push(paint.r, paint.g, paint.b, paint.r, paint.g, paint.b);
      }
      faces.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
    }
  }
  const asphalt = 0x383643,
    ivory = 0xfff5de;
  strip(-0.72, -0.023, 0, 0, () => asphalt);
  strip(-0.023, 0.023, 0, 0, (i) => (i % 10 < 5 ? ivory : asphalt));
  strip(0.023, 0.72, 0, 0, () => asphalt);
  for (const s of [-1, 1]) {
    strip(0.72 * s, 0.89 * s, 0, 0, (i) => (Math.floor(i / 4) % 2 ? ivory : 0xf63430));
    strip(0.89 * s, 0.89 * s, 0, -0.1, () => 0x262331);
    strip(0.89 * s, 0.83 * s, -0.1, -0.23, () => 0xffad11);
    strip(0.83 * s, 0.78 * s, -0.23, -0.29, () => 0xa8571f);
  }
  // Follow the crown of the road even across the painted finish line.
  const finish = path.findIndex(({ center }) => center.x >= 0 && center.z > 0);
  for (let row = 0; row < 3; row++) {
    const i = finish - 2 + row * 2;
    for (let tile = 0; tile < 8; tile++) {
      if ((row + tile) % 2) continue;
      const base = points.length / 3;
      paint.setHex(ivory);
      for (const { center, side, normal } of [path[i], path[i + 2]]) {
        for (const edge of [tile, tile + 1]) {
          points.push(
            ...center
              .clone()
              .addScaledVector(side, 0.18 * edge - 0.72)
              .addScaledVector(normal, 0.01)
              .toArray(),
          );
          colors.push(paint.r, paint.g, paint.b);
        }
      }
      faces.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  parent.add(new T.Mesh(geometry, new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide })));

  const column = new T.CylinderGeometry(0.1, 0.16, 1, 12);
  const frame = new T.MeshStandardMaterial({ color: 0xe9971c });
  const supports = new T.InstancedMesh(column, frame, 32);
  for (let i = 0; i < 32; i++) {
    const { center } = path[i * 12];
    const h = center.y + 3.56;
    supports.setMatrixAt(i, new T.Matrix4().makeScale(1, h, 1).setPosition(center.x, h / 2 - 3.7, center.z));
  }
  parent.add(supports);
  return supports;
}

export function coaster(parent: T.Group) {
  const supports = road(parent);
  trackShadow(parent);
  const lights = bulbs(parent, 53, .045, i => {
    const { center, side, normal } = sample(.018 + i * .009);
    return center.addScaledVector(side, -.87).addScaledVector(normal, -.16).toArray();
  });
  let time = 0;
  const racers = (["bolt", "inferno"] as const).map((id, i) => {
    const bot = buildRobot(id);
    const settings = defaults(id);
    settings.motion = "Idle";
    settings.face = "Happy";
    pose(bot, settings, 0);
    const kart = new T.Group();
    parent.add(kart);
    kart.add(bot.root);
    const scale = 0.48;
    bot.root.scale.setScalar(scale);
    shadow(kart, 0, 0.035, 0, 1.8, 2.1, 0.9);
    let distance = length * (0.17 + i * 0.51);
    return (dt: number) => {
      const { center, side, normal, forward } = sample(distance / length);
      kart.position.copy(center);
      kart.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(side, normal, forward));
      // Trade speed for height on the climbs, then accelerate into the dips.
      const step = dt * Math.sqrt(10 + 9 * (0.1 - center.y));
      distance = (distance + step) % length;
      for (const { spin, radius } of bot.kart!.axles) spin.rotation.x += step / (radius * scale);
    };
  });
  return {
    advance(dt: number) {
      time += dt;
      lights.frame(time);
      racers.forEach((drive) => drive(dt));
    },
    dispose() {
      supports.dispose();
      lights.dispose();
    },
  };
}

function trackShadow(parent: T.Group) {
  // Bake the track shadow once so the whole loop takes one draw call.
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;
  ctx.filter = "blur(18px)";
  ctx.lineWidth = 54;
  for (let i = 0; i <= segments; i++) {
    const p = circuit.getPointAt(i / segments);
    ctx.lineTo(512 + p.x * 40, 256 + p.z * 40);
  }
  ctx.closePath();
  ctx.stroke();
  const shade = new T.Mesh(
    new T.PlaneGeometry(25.6, 12.8),
    new T.MeshBasicMaterial({ map: new T.CanvasTexture(canvas), transparent: true, opacity: .26, depthWrite: false }),
  );
  shade.rotation.x = -Math.PI / 2;
  shade.position.y = -3.71;
  parent.add(shade);
}
