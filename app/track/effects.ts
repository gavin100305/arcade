import * as T from "three";
import { circuit, frame, weather } from "./circuit";
import { V } from "./kit";
import type { Impact, Vehicle } from "./physics";

// Pooled geometry, including the debris, stays in world space after contact.
export function effects(scene: T.Scene) {
  const wet = weather === "rain";
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const sparks = new T.InstancedMesh(
    new T.OctahedronGeometry(1),
    new T.MeshBasicMaterial({ toneMapped: false }),
    38,
  );
  const smoke = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 0),
    new T.MeshBasicMaterial({ transparent: true, depthWrite: false, opacity: 0.17, color: 0xf1f5ff }),
    36,
  );
  // Warm tyre dust opens into pale blue puffs in the sea breeze.
  const dust = new T.Color(wet ? 0xbde7ff : circuit === "kitsune" ? 0xffbfd8 : circuit === "canyon" ? 0xffa373 : 0xffe7bb);
  const mist = new T.Color(0xd3f8ff);
  const tint = new T.Color();
  smoke.material.opacity = wet ? .12 : .29;
  const transform = new T.Object3D();
  const origin = new V();
  const velocity = Array.from({ length: 38 }, (_, i) => {
    sparks.setColorAt(i, new T.Color([0xffc215, 0xff6229, 0xfff6c7][i % 3]));
    return new V();
  });
  const puffs = Array.from({ length: 36 }, () => ({ p: new V(), age: 1 }));
  for (const mesh of [sparks, smoke]) {
    mesh.frustumCulled = false;
    mesh.count = 0;
    scene.add(mesh);
  }
  let age = 1,
    power = 0,
    cursor = 0,
    untilPuff = 0;
  return {
    hit(hit: Impact, speed: number) {
      age = 0;
      power = Math.min(1, hit.strength / 13);
      const f = frame(hit.d);
      origin.copy(f.at(hit.x, 0.86));
      sparks.count = reduced.matches ? 0 : Math.floor(10 + power * 28);
      velocity.forEach((v, i) => {
        const a = i * 2.4;
        v.copy(f.right)
          .multiplyScalar(Math.cos(a) * (4 + power * 9))
          .addScaledVector(f.up, 2 + Math.random() * 9)
          .addScaledVector(f.forward, speed * 0.55 + Math.sin(a) * 8);
      });
    },
    draw(dt: number, car: Vehicle, camera: T.Camera) {
      age += dt;
      if (age >= 0.44) sparks.count = 0;
      if (sparks.count) {
        const remaining = 1 - age / 0.44;
        for (let i = 0; i < sparks.count; i++) {
          const v = velocity[i];
          transform.position.copy(origin).addScaledVector(v, age);
          transform.position.y -= 12 * age * age;
          transform.lookAt(origin);
          transform.scale.set(0.07, 0.07, 0.48 + power * 0.35).multiplyScalar(remaining);
          transform.updateMatrix();
          sparks.setMatrixAt(i, transform.matrix);
        }
        sparks.instanceMatrix.needsUpdate = true;
        const kick = power * remaining ** 3;
        camera.rotateZ(Math.sin(age * 74) * kick * 0.045);
        camera.position.y += Math.sin(age * 92) * kick * 0.28;
      }
      untilPuff -= dt;
      const spray = wet && Math.abs(car.speed) > 10;
      if (!reduced.matches && (spray || (car.drift > .32 && Math.abs(car.steer) > .15)) && untilPuff <= 0) {
        const f = frame(car.d - 1.4);
        for (const side of [-1, 1]) {
          const puff = puffs[cursor++ % puffs.length];
          puff.age = 0;
          puff.p.copy(f.at(car.x + side * 1.12, 0.2));
        }
        untilPuff = 0.033;
      }
      smoke.count = 0;
      for (const puff of puffs) {
        puff.age += dt;
        if (puff.age >= 0.57) continue;
        transform.position.copy(puff.p);
        transform.position.y += puff.age * 1.6;
        transform.position.x += puff.age * (wet ? .6 : 1.8);
        smoke.setColorAt(smoke.count, tint.copy(dust).lerp(mist, puff.age / .57));
        transform.scale.setScalar(0.51 * Math.sin((Math.PI * puff.age) / 0.57));
        transform.updateMatrix();
        smoke.setMatrixAt(smoke.count++, transform.matrix);
      }
      if (smoke.instanceColor && smoke.count) smoke.instanceColor.needsUpdate = true;
      smoke.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      for (const mesh of [sparks, smoke]) {
        scene.remove(mesh);
        mesh.geometry.dispose();
        mesh.material.dispose();
        mesh.dispose();
      }
    },
  };
}
