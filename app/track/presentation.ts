import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { celebrations, duration } from "../characters/celebrations";
import { circuit, frame } from "./circuit";
import { basis, paint, rotation, V } from "./kit";
import type { driver } from "./drive";

export function panorama(camera: T.PerspectiveCamera, time: number, reduced: boolean) {
  const shot = time < 3.6 ? 0 : time < 6.4 ? 1 : 2;
  const u = reduced
    ? 0.55
    : shot === 0
      ? time / 3.6
      : shot === 1
        ? (time - 3.6) / 2.8
        : T.MathUtils.smoothstep(time, 6.4, 9.35);
  if (circuit === "city" && shot < 2) {
    camera.fov = 57;
    if (shot === 0) {
      camera.position.copy(frame(-92+62*u).at(3,122-86*u));
      camera.lookAt(frame(48).at(0,4));
    } else {
      camera.position.copy(frame(54+12*u).at(-7.5,2.8));
      camera.lookAt(frame(79).at(-2.6,1.4));
    }
  } else if (shot === 0) {
    camera.fov = 54;
    camera.position.set(370 - 250 * u, 245 - 95 * u, 410 + 45 * u);
    camera.lookAt(15 - 95 * u, 10, 10 + 80 * u);
  } else if (shot === 1) {
    const f = frame(-50 + 34 * u);
    camera.fov = 59;
    camera.position.copy(f.at(6 + 4 * u, 6.7 - 2.3 * u));
    camera.lookAt(f.at(19, 5).addScaledVector(f.forward, 14 - 9 * u));
  } else {
    const f = frame(-34);
    camera.fov = 56;
    camera.position.copy(f.at(-8 * (1 - u), 5.2 + 10 * (1 - u))).addScaledVector(f.forward, -13 - 22 * (1 - u));
    camera.lookAt(f.at(0, 1.3).addScaledVector(f.forward, 7 + 24 * (1 - u)));
  }
}

export type Finale = "winner" | "dance" | "podium" | "results";
export function ceremony(scene: T.Scene, reduced: boolean, rand = Math.random) {
  const move = celebrations[Math.floor(rand() * celebrations.length)];
  const stage = new T.Group();
  const f = frame(-25);
  stage.position.copy(f.at(2, 0.1));
  stage.quaternion.copy(basis(f)).multiply(rotation(-Math.PI / 2));
  const box = new RoundedBoxGeometry(1, 1, 1, 2, 0.075);
  const tints = [0xffce29, 0xcedff7, 0xf28d53];
  const columns = tints.map((color, i) => {
    const height = [1.65, 1.16, 0.89][i];
    const x = [0, -3.18, 3.18][i];
    const root = new T.Group();
    root.position.x = x;
    stage.add(root);
    function slab(y: number, h: number, shade: number, width: number, depth = 2.7) {
      const slab = new T.Mesh(box, new T.MeshStandardMaterial({ color: shade, metalness: 0.25, roughness: 0.38 }));
      slab.position.y = y;
      slab.scale.set(width, h, depth);
      root.add(slab);
    }
    slab((height - 0.13) / 2, height - 0.13, 0x142340, 3.08);
    slab(height - 0.08, 0.16, color, 3.14);
    slab(0.1, 0.08, color, 3.12, 2.72);
    const map = paint(256, 256, (c) => {
      c.fillStyle = "#" + color.toString(16);
      c.textAlign = "center";
      c.font = "italic 1000 244px Arial Black, sans-serif";
      c.fillText(String(i + 1), 120, 217);
    });
    const size = Math.min(height - 0.24, 1.2);
    const face = new T.Mesh(new T.PlaneGeometry(size, size), new T.MeshBasicMaterial({ map, transparent: true }));
    face.position.set(0, height / 2, 1.36);
    root.add(face);
    return { root, height, x };
  });
  const flakes = new T.InstancedMesh(
    new T.PlaneGeometry(0.075, 0.155),
    new T.MeshBasicMaterial({ side: T.DoubleSide }),
    320,
  );
  flakes.frustumCulled = false;
  const particle = new T.Object3D();
  const palette = [0xffd536, 0xfff5d5, 0x00d5ff, 0xff4c38];
  for (let i = 0; i < flakes.count; i++) flakes.setColorAt(i, new T.Color(palette[i % 4]));
  stage.add(flakes);
  stage.visible = false;
  scene.add(stage);
  stage.updateMatrixWorld();
  const point = (x: number, y: number, z: number) => new V(x, y, z).applyMatrix4(stage.matrixWorld);
  const end = 3 + duration[move] + 1;
  return {
    end,
    dance(camera: T.PerspectiveCamera, time: number, winners: ReturnType<typeof driver>[]) {
      stage.visible = true;
      const t = time - 3;
      const reveal = reduced ? Number(t >= 4) : T.MathUtils.smoothstep(t, 3.4, 5.3);
      columns.forEach(({ root, height, x }, i) => {
        const kart = winners[i];
        root.visible = !!kart && (i === 0 || reveal > 0);
        if (!kart || !root.visible) return;
        const rise = i === 0 ? 1 : reveal;
        root.scale.y = rise;
        kart.celebrate(
          point(x, height * rise, 0),
          stage.quaternion,
          i === 0 ? move : "Head Bounce",
          reduced ? 0.35 : t * (i === 0 ? 1 : 0.55) + i,
        );
      });
      flakes.visible = !reduced;
      if (!reduced) {
        for (let i = 0; i < flakes.count; i++) {
          const age = (t * (0.78 + (i % 7) * 0.07) + i * 1.618) % 4;
          particle.position.set(
            6.3 * Math.sin(i * 17) + 0.6 * Math.sin(age * 3 + i),
            9 - 2.65 * age,
            3.2 * Math.cos(i * 1.47),
          );
          particle.rotation.set(i + t * 5, age * 5, i * 3 + age * 1.9);
          particle.updateMatrix();
          flakes.setMatrixAt(i, particle.matrix);
        }
        flakes.instanceMatrix.needsUpdate = true;
      }
      camera.fov = 42;
      const distance = (6.7 + reveal * 5) * Math.max(1, 1.42 / camera.aspect);
      const focus = winners.length === 2 ? -1.59 * reveal : 0;
      camera.position.copy(
        point(focus + (reduced ? 0 : 1.8 * Math.sin(t * 0.69 - 1) * (1 - reveal)), 3.1 + reveal * 0.45, distance),
      );
      camera.lookAt(point(focus, 3.38 - reveal * 1.14, 0));
    },
    dispose() {
      scene.remove(stage);
      stage.traverse((o) => {
        if (o instanceof T.Mesh) {
          if (o.geometry !== box) o.geometry.dispose();
          o.material.map?.dispose();
          o.material.dispose();
        }
      });
      box.dispose();
      flakes.dispose();
    },
  };
}
