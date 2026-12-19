import { filmLength } from "./timing";
import { confetti, routine } from "./finale";
import * as T from "three";
import { box, lit, red, blue } from "./ring";
import { arena } from "./arena";
import { walkout, type Boxer } from "./walkout";
import { official } from "./official";
import { defaults, pose } from "../characters/pose";
import { moves } from "./combat";
import { moveDuration } from "../characters/boxing";
import type { Match } from "./rules";

export function boutView(canvas: HTMLCanvasElement, ids: Boxer[]) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(1.5, devicePixelRatio));
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(40, 1, 0.1, 80);
  const stadium = arena(scene),
    show = walkout(scene, stadium, ids),
    ref = official(scene);
  show.update(filmLength, 0, camera);
  show.corners.forEach(({ bot }, i) => {
    for (const arm of [bot.left, bot.right])
      box(
        arm.shoulder,
        0.25,
        0.105,
        0.26,
        0,
        -0.17,
        0,
        lit(i ? blue : red),
        0.025,
      );
  });
  const shower = confetti(scene);
  const settings = ids.map((id) => defaults(id));
  const resize = () => {
    const { clientWidth: w, clientHeight: h } = canvas;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = Math.max(
      40,
      (Math.atan(0.61 / camera.aspect) * 360) / Math.PI,
    );
    camera.updateProjectionMatrix();
  };
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  function render(m: Match, t: number) {
    const count = m.phase === "count",
      intro = m.phase === "intro";
    camera.position.set(0, count ? 4.25 : 3.35, count ? 7.8 : 7.25);
    camera.lookAt(0, 1.24, 0);
    const final = m.phase === "winner";
    const move = final ? T.MathUtils.smoothstep(m.age, 1.65, 2.6) : 0;
    shower(final ? m.age : -1, m.winner);
    if (final) {
      camera.position.set(0, 3.55, 7.65 - move * 0.65);
      camera.lookAt(0, 1.49, 0);
    }
    ref(m, t);
    show.corners.forEach(({ bot, shadows, coach }, i) => {
      const fallen = count && m.down === i;
      const fall = fallen
        ? T.MathUtils.smoothstep(m.age, 0, 0.55) *
          (m.players[i].downs === 1
            ? 1 - T.MathUtils.smoothstep(m.age, 4.8, 5.7)
            : 1)
        : 0;
      const p = m.players[i],
        a = p.action;
      const progress = a ? p.elapsed / moves[a][0] : 0;
      const contact = a === "Kick" || a === "Slam" ? 0.5 : 0.38;
      const reach =
        a && moves[a][2]
          ? Math.max(0, 1 - Math.abs(progress - contact) * 3)
          : 0;
      const distance = count
        ? 1.57
        : intro
          ? 1.88 - 0.87 * T.MathUtils.smoothstep(m.age, 2.2, 3)
          : m.phase === "break"
            ? 2.45
            : 1.01 -
              reach * 0.46 +
              (a === "Dodge" ? 0.48 * Math.sin(progress * Math.PI) : p.stun);

      const opts = settings[i];
      opts.motion = "Idle";
      opts.face = "Focused";
      if (a) {
        opts.motion = "Action";
        opts.move =
          a === "Kick"
            ? "Front kick"
            : a === "Slam"
              ? "Hammer slam"
              : a === "Dodge"
                ? "Pull back"
                : a;
      }
      const won = final && i === m.winner,
        dance = won && m.age >= 3.6;
      if (won) {
        opts.face = "Happy";
        if (dance) opts.motion = routine[ids[i]];
      }
      pose(
        bot,
        opts,
        dance
          ? m.age - 3.6
          : a
            ? moveDuration * (a === "Block" ? 0.4 : progress)
            : t,
      );
      bot.body.rotation.x -= p.stun * 2;
      bot.root.position.set(-distance, 0, 0);
      bot.root.rotation.set(0, Math.PI * (i ? 0.55 : 0.45), 0);
      bot.athlete.rotation.x -= fall * 1.48;
      bot.athlete.position.y -= fall * 0.65;
      if (final) {
        bot.root.position.set(
          won ? -0.85 * (1 - move) : -2.55,
          0,
          (i ? -1 : 1) * (won ? 0.45 : -1.65),
        );
        bot.root.rotation.y = won ? i * Math.PI : Math.PI * 0.5;
        if (won && !dance)
          for (const arm of [bot.left, bot.right]) {
            arm.shoulder.rotation.set(
              -0.2,
              0,
              arm.side * (2.5 + 0.12 * Math.sin(t * 7)),
            );
            arm.elbow.rotation.set(-0.35, 0, 0);
          }
        if (!won) {
          bot.head.rotation.x = 0.36;
          for (const arm of [bot.left, bot.right]) {
            arm.shoulder.rotation.set(-0.1, 0, arm.side * 0.28);
            arm.elbow.rotation.set(-0.42, 0, 0);
          }
        }
      }
      shadows[0].position.copy(bot.root.position).y = 0.012;
      coach.left.shoulder.rotation.z = 2.1 + 0.24 * Math.sin(t * 5);
    });
    stadium.update(t, camera);
    renderer.render(scene, camera);
  }
  return {
    render,
    dispose() {
      observer.disconnect();
      show.dispose();
      stadium.dispose();
      scene.traverse((n) => {
        if (n instanceof T.Mesh || n instanceof T.Sprite) {
          n.geometry.dispose();
          n.material.map?.dispose();
          n.material.dispose();
          if (n instanceof T.InstancedMesh) n.dispose();
        }
      });
      renderer.dispose();
    },
  };
}
