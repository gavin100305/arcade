import { MathUtils, PerspectiveCamera, Vector3, type Mesh, type Group } from "three";
import { grip } from "../characters/pose";
import type { Robot } from "../characters/robot";
import { ballRadius, craneCamera } from "./court";
import { side } from "./rally";
const { smoothstep: ease } = MathUtils;
export const cuts = [0, 3, 5, 7, 9, 11, 12, 13, 14, 16];
export function shotAt(t: number) {
  return cuts.findLastIndex((start) => t >= start);
}
export function introTime(age: number, reduced: boolean) {
  const t = age / 60;
  return reduced ? (t < 8 ? 8 : t < 14 ? 10 : 16) : t;
}
const tunnel = (u: number) => 20.6 - u * 3;
function bounce(t: number) {
  const b =
    t < 0.7 ? t / 0.7 : t < 1.7 ? t - 0.7 : t < 2.35 ? (t - 1.7) / 0.65 : t < 2.75 ? (t - 2.35) / 0.4 : 1;
  return (
    ballRadius + (t < 0.7 ? 1.05 * (1 - b * b) : (t < 1.7 ? 1.22 : t < 2.35 ? 0.52 : 0.19) * 4 * b * (1 - b))
  );
}
export function openingCamera(camera: PerspectiveCamera, end: PerspectiveCamera, t: number) {
  const shot = shotAt(t),
    u = t - cuts[shot],
    k = shot % 2 ? -1 : 1;
  const aspect = (camera.aspect = end.aspect);
  let lens = 40;
  if (shot === 0) {
    const pull = ease(t, 0.15, 3),
      y = bounce(t);
    camera.position.set(-0.58 + pull * 6, y * (1 - pull) + pull * 4.2, -2.32 + 0.56 + pull * 9);
    camera.lookAt(-0.58 + pull * 0.58, y * (1 - pull) + pull * 1.25, -2.32 + pull * 2.32);
    lens = 46;
  } else if (shot < 5) {
    const running = shot < 3,
      x = running ? tunnel(u) : 6.75;
    camera.position.set(
      k * (x - (running ? 5.5 : 5.2) + 0.42 * u),
      running ? 1.24 - 0.26 * u : 0.59 + 0.18 * u,
      (u - 1) * 0.67,
    );
    camera.lookAt(k * x, running ? 1.24 : 1.28, 0);
    lens = running ? 40 : 43;
  } else if (shot < 7) {
    camera.position.set(k * (6.05 - 2.08), 1.62, -2.52 + 1.16 - 0.43 * u);
    camera.lookAt(k * 6.05, 1.79, -2.52);
    lens = 29;
  } else if (shot === 7) {
    camera.position.set(0.8 - u * 1.6, 2.28 + u * 0.48, 10.5);
    camera.lookAt(0, 1.26, 0);
    lens = 71;
  } else return craneCamera(camera, end, 20, ease(t, 14, 15.94));
  camera.fov = (360 / Math.PI) * Math.atan(Math.tan((lens * Math.PI) / 360) * Math.max(1, 1.52 / aspect));
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}

type Actor = { bot: Robot; id: string; base: Mesh[] };
type Prop = { ball: Group; shade: Mesh; outline: Mesh; rim: Mesh };
export function introduction(t: number, actors: Actor[], props: Prop[]) {
  const shot = shotAt(t),
    u = t - cuts[shot],
    run = shot === 1 || shot === 2,
    line = shot === 3 || shot === 4;
  props.forEach(({ ball, outline, rim, shade }, j) => {
    outline.scale.setScalar(1.015);
    rim.scale.setScalar(1.022);
    if (!j && !shot) {
      ball.position.y = bounce(t);
      ball.rotation.set(3.5 * t, 0.45, 1.1 * t);
    }
    if (shot >= 7 && t < 14.85) {
      const a = ease(t, 13, 14.85);
      ball.position.x += (j ? 1 : -1) * (1 - a) * 1.65;
      ball.rotation.z += (j ? -1 : 1) * 7 * a;
    }
    ball.visible = shade.visible = !(line || run || shot === 5 || shot === 6);
    shade.position.set(ball.position.x, 0.01, ball.position.z);
  });
  const hand = new Vector3();
  actors.forEach(({ bot, id, base }, i) => {
    const k = side(i),
      lane = i % 2 ? 1 : -1;
    base.forEach((o, j) => (o.visible = j === 0));
    bot.root.visible = shot !== 0 && (!(run || line) || k === (shot % 2 ? -1 : 1));
    if (!bot.root.visible || !(run || line)) return;
    const wave = Math.sin(2 * Math.PI * u + lane * 0.12);
    const pulse = Math.sin(Math.PI * ease(u, i % 2 ? 0.55 : 0.15, i % 2 ? 1.84 : 1.46));
    const hop = id === "dash" && line ? Math.max(0, 1 - ((u - (i % 2 ? 1.04 : 0.68)) / 0.31) ** 2) * 0.44 : 0;
    const tap = run ? ease(u, 0.42, 0.92) - ease(u, 1.13, 1.65) : 0;
    const x = k * (run ? tunnel(u) : 6.75),
      z = lane * (run ? 1.12 - 0.36 * tap : 1.18);
    bot.root.position.set(x, hop, z);
    bot.root.rotation.y = (-k * Math.PI) / 2 - lane * k * (line ? 0.17 : tap * 0.16);
    base[0].position.set(x, 0.022, z);
    const step = run ? wave : 0,
      roll = line && id === "ember" ? pulse : 0;
    const bend = 0.36 + (id === "tank" && line ? 0.34 * pulse : 0);
    bot.athlete.position.y = 0.183 + 0.931 * Math.cos(bend) * Math.cos(0.18) + 0.04 * step * step;
    bot.body.rotation.set(0.13 + 0.06 * step, 0.18 * step + 0.58 * roll, 0.08 * step - 0.27 * roll);
    bot.head.rotation.set(
      -0.1 - 0.08 * pulse,
      -bot.body.rotation.y * 0.82 + 0.22 * lane * k * tap,
      0.07 * step,
    );
    for (const arm of [bot.left, bot.right]) {
      const a = arm.side;
      arm.upper.rotation.set(-bend + a * step * 0.64, 0, 0.18 * a);
      arm.lower.rotation.set(2 * bend + 0.37 * Math.max(0, -step * a), 0, 0);
      arm.foot.quaternion.copy(arm.lower.quaternion).premultiply(arm.upper.quaternion).invert();
      const inward = a === -k * lane;
      if (run)
        hand.set(
          a * (0.48 + (inward ? 0.39 * tap : 0)),
          0.06 - 0.26 * step * a + (inward ? 0.25 * tap : 0),
          0.37 + 0.29 * Math.max(0, -step * a),
        );
      else if (id === "tank") hand.set(a * 0.31, 0.01 + 0.32 * pulse, 0.54 + 0.13 * pulse);
      else if (inward) hand.set(a * 0.43, -0.05 + 0.31 * pulse, 0.49);
      else hand.set(a * 0.86, -0.22 + 0.12 * pulse + (id === "dodgeball" ? 0.15 * Math.sin(7 * u) : 0), 0.46);
      grip(arm, hand);
    }
    if (line) {
      // Anchor the prop to the solved palms, even at the arm's reach limit.
      const { ball } = props[i % 2];
      ball.visible = true;
      const outer = bot.left.side === k * lane ? bot.left : bot.right;
      if (id === "tank") {
        bot.left.palm.getWorldPosition(ball.position);
        bot.right.palm.getWorldPosition(hand);
        ball.position.lerp(hand, 0.5);
        ball.position.addScaledVector(
          bot.body.getWorldDirection(hand),
          0.145 + Math.pow(Math.max(0, 1 - u * 1.7), 2) * 1.15,
        );
      } else {
        outer.palm.getWorldPosition(ball.position);
        ball.position.addScaledVector(
          hand.set(outer.side * 0.45, 0.65, 0.65).transformDirection(bot.body.matrixWorld),
          0.305,
        );
      }
      ball.rotation.set(u, id === "orbit" ? u * 12 : u, u * 0.6);
    }
  });
}
