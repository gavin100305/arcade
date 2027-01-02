import * as T from "three";
import { frame, length, weather } from "./circuit";
import { basis, paint, type Kit, V } from "./kit";

function metro({ scene, put, beam }: Kit) {
  const exterior = paint(1024, 256, (c) => {
    const steel = c.createLinearGradient(0, 0, 0, 256);
    steel.addColorStop(0, "#4d5b69");
    steel.addColorStop(0.16, "#c3cbd2");
    steel.addColorStop(0.76, "#889498");
    steel.addColorStop(1, "#28323e");
    c.fillStyle = steel;
    c.fillRect(0, 0, 1024, 256);
    c.fillStyle = "#0e4449";
    c.fillRect(0, 38, 1024, 122);
    c.fillStyle = "#ec862e";
    c.fillRect(0, 166, 1024, 9);
    for (let i = 0; i < 12; i++) {
      const x = 12 + i * 84,
        door = i === 1 || i === 6 || i === 10;
      if (door) {
        c.fillStyle = "#2d5056";
        c.fillRect(x - 4, 20, 86, 217);
      }
      c.fillStyle = "#101c28";
      c.fillRect(x, 53, 76, 92);
      c.fillStyle = weather === "night" ? "#ffe4b8" : "#b9d6da";
      c.fillRect(x + 5, 58, 66, 80);
      c.fillStyle = "#fff";
      c.fillRect(x + 7, 63, 60, 4);
      c.fillStyle = "#263038";
      if (i % 3 !== 1) {
        c.beginPath();
        c.arc(x + 38, 95 + (i % 4) * 6, 10, 0, Math.PI * 2);
        c.fill();
        c.fillRect(x + 20, 105 + (i % 4) * 6, 36, 34);
      }
      if (door) c.fillRect(x + 36, 21, 5, 216);
    }
    c.fillStyle = "#141e28";
    c.fillRect(0, 237, 1024, 19);
  });
  const body = new T.BoxGeometry(14, 3.3, 3.3);
  const shell = new T.MeshStandardMaterial({ color: 0x54606b });
  const glass = new T.MeshBasicMaterial({ map: exterior });
  const trains = [91, 602, 1060, 2940].map((d, index) => {
    const f = frame(d),
      q = basis(f);
    put("box", 0x39434c, f.at(0, 10), 44, 1.2, 4.9, q);
    for (const s of [-1, 1]) {
      put("box", 0x25313e, f.at(s * 14, 5), 1.18, 10, 4, q);
      // Long enclosed platforms hide the ends of the moving carriages.
      put("box", 0x37414a, f.at(s * 24, 12.4), 17, 5.6, 5.5, q);
      put("box", 0x192127, f.at(s * 15.48, 12.4), 0.1, 4.3, 4.4, q);
      put("box", 0x85929a, f.at(s * 23.8, 15.2), 17.7, 0.3, 5.9, q);
      for (const y of [9.45, 10.54]) put("box", 0x6e7272, f.at(s * 10.75, y), 21.5, 0.17, 5.24, q);
      beam(f.at(s * 14, 6), f.at(s * 9, 9.6), 0.54, 0x4c5050);
    }
    const cars = Array.from({ length: 5 }, () => {
      const coach = new T.Mesh(body, [shell, shell, shell, shell, glass, glass]);
      coach.quaternion.copy(q);
      scene.add(coach);
      return coach;
    });
    return (time: number) => {
      const head = ((time * 12 + 75 + index * 41) % 154) - 24;
      cars.forEach((car, i) => {
        const x = (head - i * 14.4) * (index % 2 ? -1 : 1);
        car.visible = Math.abs(x) < 24;
        if (car.visible) car.position.copy(f.point).addScaledVector(f.up, 12.32).addScaledVector(f.right, x);
      });
    };
  });
  return (time: number) => trains.forEach((update) => update(time));
}

// Animate only pedestrians inside the local street segment. The time-based
// gait and path stay identical between different split-screen cameras.
function sidewalks(scene: T.Scene) {
  const walkers: {
    d: number;
    side: number;
    dir: number;
    speed: number;
    anchor: T.Vector3;
    colour: number;
  }[] = [];
  for (let d = 0; d < length; d += 9.7) {
    if ((d > 1620 && d < 2240) || (d > 2340 && d < 2700)) continue;
    const k = walkers.length;
    walkers.push({
      d,
      side: k % 2 ? 1 : -1,
      dir: k % 5 < 2 ? 1 : -1,
      speed: 1.05 + 0.53 * Math.abs(Math.sin(k * 24)),
      anchor: frame(d).point,
      colour: [0x26374d, 0x735642, 0x8a3728, 0x28332e, 0xae9879, 0x494451, 0x585e68][k % 7],
    });
  }
  const bodies = new T.InstancedMesh(
    new T.CapsuleGeometry(0.5, 1, 3, 6),
    new T.MeshStandardMaterial(),
    walkers.length * 11,
  );
  bodies.frustumCulled = false;
  bodies.instanceMatrix.setUsage(T.DynamicDrawUsage);
  const map = paint(64, 64, (c) => {
    const gradient = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    gradient.addColorStop(0, "#000c");
    gradient.addColorStop(1, "#0000");
    c.fillStyle = gradient;
    c.fillRect(0, 0, 64, 64);
  });
  const shadows = new T.InstancedMesh(
    new T.PlaneGeometry(1.3, 1.35).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
    walkers.length,
  );
  shadows.frustumCulled = false;
  scene.add(bodies, shadows);
  const pose = new T.Object3D(),
    shade = new T.Color(),
    axis = new V(0, 1, 0),
    delta = new V();
  const limb = (a: T.Vector3, b: T.Vector3, width: number, color: number) => {
    delta.subVectors(b, a);
    pose.position.lerpVectors(a, b, 0.5);
    pose.scale.set(width, delta.length() * 0.63, width);
    pose.quaternion.setFromUnitVectors(axis, delta.normalize());
    pose.updateMatrix();
    bodies.setColorAt(bodies.count, shade.setHex(color));
    bodies.setMatrixAt(bodies.count++, pose.matrix);
  };
  return (time: number, camera: T.Camera) => {
    bodies.count = shadows.count = 0;
    for (const { anchor, d, side, dir, speed, colour } of walkers) {
      if (camera.position.distanceToSquared(anchor) > 155 ** 2) continue;
      const t = (time * speed + d * 2.43) % 54;
      const f = frame(d + dir * (13.5 - Math.abs(27 - t)));
      const facing = dir * (t < 27 ? 1 : -1);
      const step = time * speed * 4.62 + d;
      const bounce = 0.04 * Math.sin(step * 2);
      const p = (x: number, y: number, z: number) =>
        f.at(side * (12.13 + speed * 0.61) + x, y + 0.21).addScaledVector(f.forward, z * facing);
      shadows.setMatrixAt(
        shadows.count++,
        pose.matrix.makeRotationFromQuaternion(basis(f)).setPosition(p(0, 0.017, 0)),
      );
      limb(p(0, 0.83 + bounce, 0), p(0, 1.47 + bounce, 0.045), 0.411, colour);
      limb(p(0, 1.51 + bounce, 0.052), p(0, 1.72 + bounce, 0.07), 0.217, 0xa67c60);
      limb(p(0, 1.66 + bounce, 0.04), p(0, 1.77 + bounce, 0.04), 0.235, 0x282221);
      for (const s of [-1, 1]) {
        const swing = s * Math.sin(step);
        const knee = p(0.109 * s, 0.47, 0.19 * swing + 0.06);
        const ankle = p(0.11 * s, 0.09 + 0.115 * Math.max(0, s * Math.cos(step)), 0.34 * swing);
        limb(p(0.11 * s, 0.89 + bounce, 0), knee, 0.172, 0x202631);
        limb(knee, ankle, 0.125, 0x202631);
        const elbow = p(0.236 * s, 1.14 + bounce, -0.14 * swing);
        limb(p(0.19 * s, 1.46 + bounce, 0), elbow, 0.138, colour);
        limb(elbow, p(0.228 * s, 0.9 + bounce, 0.09 - 0.22 * swing), 0.116, colour);
      }
    }
    shadows.instanceMatrix.needsUpdate = true;
    bodies.instanceMatrix.needsUpdate = true;
    if (bodies.instanceColor) bodies.instanceColor.needsUpdate = true;
  };
}

export function cityLife(world: Kit) {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const train = metro(world),
    people = sidewalks(world.scene);
  return (time: number, camera: T.Camera) => {
    const t = reduced.matches ? 0 : time;
    train(t);
    people(t, camera);
  };
}
