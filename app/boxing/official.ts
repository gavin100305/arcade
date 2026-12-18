import * as T from "three";
import { buildRobot } from "../characters/robot";
import { pose, defaults } from "../characters/pose";
import { box, ink } from "./ring";
import type { Match } from "./rules";

export function official(scene: T.Scene) {
  const ref = buildRobot("wave"),
    settings = defaults("wave");
  settings.motion = "Idle";
  ref.root.scale.setScalar(0.82);
  ref.accent.color.setHex(0xf6f4ea);
  ref.setNumber("R");
  for (let i = -3; i <= 3; i++)
    box(ref.body, 0.063, 0.51, 0.05, i * 0.119, 0.03, 0.312, ink, 0.015);
  box(ref.body, 0.22, 0.09, 0.09, 0, 0.31, 0.33, 0xe83142, 0.03);
  const shadow = new T.Mesh(
    new T.CircleGeometry(0.57, 32),
    new T.MeshBasicMaterial({ color: ink, transparent: true, opacity: 0.34 }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.y = 0.52;
  scene.add(ref.root, shadow);
  return (m: Match, t: number) => {
    const { age, phase } = m,
      count = phase === "count",
      start = phase === "intro";
    const retreat = start ? T.MathUtils.smoothstep(age, 1.4, 3) : 1;
    pose(ref, settings, t);
    ref.root.position.set(
      count ? (m.down ? 1 : -1) * 0.15 : -2.44 * retreat,
      0,
      count ? -1.04 : -0.55 - 1.55 * retreat,
    );
    shadow.position.copy(ref.root.position).y = 0.01;
    ref.root.rotation.y = count ? (m.down ? 1 : -1) * 0.48 : 0.65 * retreat;
    for (const limb of [ref.left, ref.right]) {
      const raise =
        count && limb.side === (m.down ? 1 : -1)
          ? 2.06 + 0.39 * Math.cos(age * Math.PI * 2)
          : 0;
      limb.shoulder.rotation.set(
        -0.17,
        0,
        limb.side *
          (0.24 +
            raise +
            (start ? 1.59 * (1 - retreat) : phase === "break" ? 1.25 : 0)),
      );
      limb.elbow.rotation.x = -0.4;
    }
    ref.head.rotation.x = count ? 0.42 : 0;
    if (phase === "winner") {
      const sign = m.winner === 0 ? -1 : 1;
      const step = T.MathUtils.smoothstep(age, 1.65, 2.6);
      ref.root.position.set(sign * (step * 2.8 - 0.8), 0, -0.35 - step * 1.7);
      ref.root.rotation.y = sign * 0.28;
      shadow.position.copy(ref.root.position).y = 0.012;
      for (const limb of [ref.left, ref.right])
        if (limb.side === sign)
          limb.shoulder.rotation.z = sign * (0.3 + 1.87 * (1 - step));
    }
    if (start) {
      ref.left.upper.rotation.x =
        0.32 * Math.sin(age * 10) * Math.sin(retreat * Math.PI);
      ref.right.upper.rotation.x = -ref.left.upper.rotation.x;
    }
  };
}
