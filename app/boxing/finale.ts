import * as T from "three";
import { celebrations } from "../characters/celebrations";
import type { Boxer } from "./walkout";

export const routine: Record<Boxer, (typeof celebrations)[number]> = {
  king: "Hip Roll",
  bandit: "Air Guitar",
  lucky: "Swing Turn",
  rumble: "Head Bounce",
  boxing: "Swing Turn",
};

// All screens use the same trajectories, sampled directly from the bout clock.
export function confetti(scene: T.Scene) {
  const paper = new T.InstancedMesh(
    new T.PlaneGeometry(0.052, 0.103),
    new T.MeshBasicMaterial({ side: T.DoubleSide }),
    180,
  );
  paper.frustumCulled = false;
  const piece = new T.Object3D();
  scene.add(paper);
  return (age: number, side: number) => {
    paper.visible = age >= 0 && age < 6;
    if (!paper.visible) return;
    for (let i = 0; i < paper.count; i++) {
      const t = age - (i % 27) * 0.055;
      const x = (i % 2 ? 1 : -1) * (3.4 - t * (0.7 + (i % 13) * 0.11));
      const y = 0.2 + (5.4 + (i % 7) * 0.56) * t - 2.6 * t * t;
      piece.position.set(x, y, -1.9 + (i % 17) * 0.16);
      piece.rotation.set(t * 6 + i, t * 3, i + t * 5);
      piece.scale.setScalar(t < 0 || y < 0 ? 0 : 1);
      piece.updateMatrix();
      paper.setMatrixAt(i, piece.matrix);
      paper.setColorAt(
        i,
        new T.Color(
          i % 3 === 0
            ? 0xfff5c9
            : i % 3 === 1
              ? 0xffcd36
              : side
                ? 0x509aff
                : 0xff3542,
        ),
      );
    }
    paper.instanceMatrix.needsUpdate = true;
    paper.instanceColor!.needsUpdate = true;
  };
}
