import * as T from "three";
import { frame } from "./circuit";
import { standingWater } from "./puddles";

// A fixed pool per kart. Drops leave the tread in world space and fall
// back to the banked contact plane even after the kart turns away.
export function tyreWater(scene: T.Scene) {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const pool = Array.from({ length: 144 }, () => ({
    start: new T.Vector3(), velocity: new T.Vector3(), age: 1, life: 0, radius: 0,
  }));
  const spray = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 0),
    new T.MeshStandardMaterial({
      color: 0xbdeaff, roughness: .15, metalness: 0, emissive: 0x304358,
      transparent: true, opacity: .76, depthWrite: false,
    }),
    pool.length,
  );
  spray.instanceMatrix.setUsage(T.DynamicDrawUsage);
  spray.frustumCulled = false;
  spray.layers.set(1);
  spray.count = 0;
  scene.add(spray);
  const pose = new T.Object3D();
  const tangent = new T.Vector3();
  const axis = new T.Vector3(0, 1, 0);
  let cursor = 0;
  const carry = [0, 0];
  return {
    draw(dt: number, d: number, x: number, speed: number, slide: number, heading: number) {
      spray.count = 0;
      const pace = Math.min(1, Math.abs(speed) / 30);
      if (pace > .07 && dt > 0) {
        const f = frame(d);
        const sin = Math.sin(heading), cos = Math.cos(heading);
        for (let i = 0; i < 2; i++) {
          const side = i ? 1 : -1;
          const lateral = x + side * 1.28 * cos - 1.22 * sin;
          const behind = -1.22 * cos - side * 1.28 * sin;
          const water = standingWater(d + behind, lateral);
          const intensity = pace * (.35 + water + Math.min(.4, Math.abs(slide) * .07));
          carry[i] += dt * intensity * (reduced.matches ? 36 : 230);
          while (carry[i] >= 1) {
            carry[i]--;
            const drop = pool[cursor++ % pool.length];
            drop.age = Math.random() * dt;
            const up = (1.4 + 4.3 * Math.random()) * (.54 + .53 * intensity);
            drop.life = (up + Math.sqrt(up * up + 2 * f.up.y * 9.81 * .12)) / (9.81 * f.up.y);
            drop.radius = (.022 + Math.random() * .044) * (.68 + intensity * .38);
            drop.start.copy(f.point).addScaledVector(f.right, lateral + (Math.random()-.5)*.38)
              .addScaledVector(f.forward, behind - speed * drop.age).addScaledVector(f.up, .12);
            drop.velocity.copy(f.right).multiplyScalar(side * (.65 + Math.random() * 3.2) + slide * .4)
              .addScaledVector(f.forward, speed * (.13 + Math.random() * .37))
              .addScaledVector(f.up, up);
          }
        }
      }
      for (const drop of pool) {
        if (drop.age >= drop.life) continue;
        const t = drop.age;
        pose.position.copy(drop.start).addScaledVector(drop.velocity, t);
        pose.position.y -= 4.905 * t * t;
        tangent.copy(drop.velocity);
        tangent.y -= 9.81 * t;
        const size = drop.radius * (1 - (t / drop.life) ** 2);
        pose.scale.set(size, size * (1 + Math.min(2, tangent.length() * .16)), size);
        pose.quaternion.setFromUnitVectors(axis, tangent.normalize());
        pose.updateMatrix();
        spray.setMatrixAt(spray.count++, pose.matrix);
        drop.age += dt;
      }
      if (spray.count) spray.instanceMatrix.needsUpdate = true;
    },
    hide() { spray.count = 0; },
    dispose() {
      scene.remove(spray);
      spray.geometry.dispose();
      spray.material.dispose();
      spray.dispose();
    },
  };
}
