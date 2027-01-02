import * as T from "three";
import { frame } from "./circuit";
import { standingWater } from "./puddles";

// Fine atomised water expands in the wake while larger beads fall out.
// Use soft, irregular edges and fade near the chase camera.
function mistClouds(count: number) {
  const material = new T.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: `
      varying vec2 offset;
      varying float opacity, phase;
      void main() {
        vec4 centre = modelViewMatrix * instanceMatrix[3];
        offset = position.xy * 2.;
        phase = instanceMatrix[3].x * .8 + instanceMatrix[3].z * .3;
        opacity = instanceMatrix[2].z * smoothstep(1.8,5.,-centre.z);
        centre.xy += position.xy * vec2(instanceMatrix[0].x, instanceMatrix[1].y);
        gl_Position = projectionMatrix * centre;
      }`,
    fragmentShader: `
      varying vec2 offset;
      varying float opacity, phase;
      void main() {
        vec2 q = offset + .075*sin(offset.yx*8.+phase);
        float falloff = max(0.,1.-dot(q,q));
        float wisps = .78+.22*sin(q.x*16.+phase+sin(q.y*13.));
        gl_FragColor = vec4(.82,.89,.94,opacity*falloff*falloff*wisps);
      }`,
  });
  return new T.InstancedMesh(new T.PlaneGeometry(), material, count);
}

// A fixed pool per kart. Drops leave the tread in world space and fall
// back to the banked contact plane even after the kart turns away.
export function tyreWater(scene: T.Scene) {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const pool = Array.from({ length: 320 }, () => ({
    start: new T.Vector3(), velocity: new T.Vector3(), age: 1, life: 0, radius: 0, mist: false, density: 0,
  }));
  const spray = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 0),
    new T.MeshStandardMaterial({
      color: 0xe3f2fa, roughness: .19, metalness: 0, emissive: 0x46525a,
      transparent: true, opacity: .64, depthWrite: false,
    }),
    pool.length,
  );
  const mist = mistClouds(pool.length);
  for (const mesh of [mist, spray]) {
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.layers.set(1);
    mesh.count = 0;
    scene.add(mesh);
  }
  const puff = new T.Matrix4();
  const pose = new T.Object3D();
  const tangent = new T.Vector3();
  const axis = new T.Vector3(0, 1, 0);
  let cursor = 0;
  const carry = [0, 0];
  return {
    draw(dt: number, d: number, x: number, speed: number, slide: number, heading: number) {
      mist.count = spray.count = 0;
      const pace = Math.min(1, Math.abs(speed) / 30);
      if (pace > .07 && dt > 0) {
        const f = frame(d);
        const sin = Math.sin(heading), cos = Math.cos(heading);
        for (let i = 0; i < 2; i++) {
          const side = i ? 1 : -1;
          const lateral = x + side * 1.28 * cos - 1.22 * sin;
          const behind = -1.22 * cos - side * 1.28 * sin;
          const water = standingWater(d + behind, lateral);
          const intensity = pace * (.53 + water + Math.min(.4, Math.abs(slide) * .07));
          carry[i] += dt * intensity * (reduced.matches ? 65 : 430);
          while (carry[i] >= 1) {
            carry[i]--;
            const drop = pool[cursor++ % pool.length];
            drop.age = Math.random() * dt;
            drop.mist = Math.random() < .35;
            drop.density = (.15 + Math.random() * .14) * Math.min(1, intensity + .34);
            const up = (.35 + 3.6 * Math.random() ** 2) * (.7 + .55 * intensity);
            drop.life = drop.mist ? .28 + Math.random() * .21
              : (up + Math.sqrt(up * up + 2 * f.up.y * 9.81 * .12)) / (9.81 * f.up.y);
            drop.radius = drop.mist ? .22 + .24 * Math.random() : .009 + Math.random() ** 2 * .021;
            drop.start.copy(f.point).addScaledVector(f.right, lateral - slide * drop.age + (Math.random()-.5)*.44)
              .addScaledVector(f.forward, behind - speed * drop.age).addScaledVector(f.up, .12);
            drop.velocity.copy(f.right).multiplyScalar(side * (Math.random() * (3.6 + 2.5 * water) - .85) + slide * .4)
              .addScaledVector(f.forward, speed * (.05 + Math.random() * .45))
              .addScaledVector(f.up, drop.mist ? .45 + up * .6 : up);
          }
        }
      }
      for (const drop of pool) {
        if (drop.age >= drop.life) continue;
        const t = drop.age;
        pose.position.copy(drop.start).addScaledVector(drop.velocity, t);
        drop.age += dt;
        if (drop.mist) {
          const age = t / drop.life;
          const width = drop.radius + .09 + t * 5.6;
          const opacity = drop.density * (1 - age) ** 2;
          puff.makeScale(width, width * .75, opacity).setPosition(pose.position);
          mist.setMatrixAt(mist.count++, puff);
          continue;
        }
        pose.position.y -= 4.905 * t * t;
        tangent.copy(drop.velocity);
        tangent.y -= 9.81 * t;
        const size = drop.radius * (1 - (t / drop.life) ** 2);
        pose.scale.set(size, size * (1 + Math.min(1.1, tangent.length() * .08)), size);
        pose.quaternion.setFromUnitVectors(axis, tangent.normalize());
        pose.updateMatrix();
        spray.setMatrixAt(spray.count++, pose.matrix);
      }
      if (mist.count) mist.instanceMatrix.needsUpdate = true;
      if (spray.count) spray.instanceMatrix.needsUpdate = true;
    },
    hide() {
      mist.count = spray.count = 0;
      for (const drop of pool) drop.life = 0;
    },
    dispose() {
      for (const mesh of [mist, spray]) {
        scene.remove(mesh);
        mesh.geometry.dispose();
        mesh.material.dispose();
        mesh.dispose();
      }
    },
  };
}
