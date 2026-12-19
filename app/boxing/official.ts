import * as T from "three";
import { buildRobot } from "../characters/robot";
import { pose, defaults } from "../characters/pose";
import { box, ink } from "./ring";
import { onCanvas } from "./footwork";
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
  let last = 0,
    flank = -1;
  return (m: Match, t: number, yaw = 0) => {
    ref.root.visible = shadow.visible = m.phase !== "walkout";
    if (!ref.root.visible) return;
    const { age, phase } = m,
      count = phase === "count",
      start = phase === "intro";
    const retreat = start ? T.MathUtils.smoothstep(age, 1.4, 3) : 1;
    pose(ref, settings, t);
    if (phase === "fight" || count) {
      const [a, b] = m.players;
      const target = count
        ? m.players[m.down]
        : { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
      const lateral = onCanvas(target, -yaw).x;
      if (lateral < -0.85) flank = 1;
      if (lateral > 0.85) flank = -1;
      const offset = onCanvas(
        { x: flank * (count ? 1.85 : 2.85), z: count ? -1.35 : -2.55 },
        yaw,
      );
      const goal = new T.Vector3(
        target.x + offset.x,
        0,
        target.z + offset.z,
      ).clampScalar(-3.74, 3.74);
      for (const p of m.players) {
        const dx = goal.x - p.x,
          dz = goal.z - p.z;
        const distance = Math.hypot(dx, dz);
        if (distance < 1.6) {
          goal.x = T.MathUtils.clamp(
            goal.x + Math.sign(dx || 1) * (1.6 - distance),
            -3.74,
            3.74,
          );
          if (Math.abs(goal.x - p.x) < 1.2)
            goal.z = p.z + (p.z < -2 ? 1 : -1) * 1.6;
        }
      }
      const length = goal.distanceTo(ref.root.position);
      const step = Math.min(length, Math.min(0.1, t - last) * 3.7);
      if (length > 0) ref.root.position.lerp(goal, step / length);
      for (const p of m.players) {
        const offset = ref.root.position
          .clone()
          .sub(new T.Vector3(p.x, 0, p.z));
        if (offset.length() < 1.55) {
          ref.root.position.add(offset.setLength(1.55 - offset.length()));
          ref.root.position.clampScalar(-3.82, 3.82);
        }
      }
      ref.root.rotation.y = Math.atan2(
        target.x - ref.root.position.x,
        target.z - ref.root.position.z,
      );
      ref.left.upper.rotation.x += Math.min(length, 0.45) * Math.sin(t * 10);
      ref.right.upper.rotation.x -= Math.min(length, 0.45) * Math.sin(t * 10);
    } else {
      flank = -1;
      ref.root.position.set(-2.44 * retreat, 0, -0.55 - 1.55 * retreat);
      ref.root.rotation.y = 0.65 * retreat;
    }
    if (phase === "break") ref.root.position.set(0, 0, -3.4);
    last = t;
    shadow.position.copy(ref.root.position).y = 0.01;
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
