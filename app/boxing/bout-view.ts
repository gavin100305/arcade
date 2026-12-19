import { relative, ringsideYaw } from "./footwork";
import { tension } from "./ropes";
import { duration, filmLength } from "./timing";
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

export function boutView(
  canvas: HTMLCanvasElement | OffscreenCanvas,
  ids: Boxer[],
  pixelRatio: number,
) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true });
  let density = Math.min(1.5, pixelRatio);
  renderer.setPixelRatio(density);
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(40, 1, 0.1, 80);
  const stadium = arena(scene, true),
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
  const flex = tension(stadium.ropes);
  const shower = confetti(scene);
  const settings = ids.map((id) => defaults(id));
  let width = canvas.width,
    height = canvas.height;
  const resize = (w = width, h = height) => {
    width = w;
    height = h;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = Math.max(
      40,
      (Math.atan(0.61 / camera.aspect) * 360) / Math.PI,
    );
    camera.updateProjectionMatrix();
  };
  resize();
  let orbit = 0,
    previous = 0,
    altitude = 0;
  let entering = false,
    frameTime = 1 / 60,
    adjustAt = 1;
  // Protect input and camera timing on integrated graphics. HUD text stays native.
  function adapt(t: number) {
    const dt = t - previous;
    previous = t;
    if (dt <= 0) return;
    frameTime += (Math.min(0.25, dt) - frameTime) * 0.12;
    if (t < adjustAt) return;
    const next =
      frameTime > 1 / 29
        ? Math.max(0.65, density - 0.2)
        : frameTime < 1 / 54
          ? Math.min(pixelRatio, 1.5, density + 0.1)
          : density;
    if (next !== density) {
      density = next;
      renderer.setPixelRatio(density);
    }
    adjustAt = t + 2;
  }
  // Don't queue more scenes behind a saturated GPU. Continue processing
  // input and networking while the previous frame is still drawing.
  const gl = renderer.getContext() as WebGL2RenderingContext;
  let pending: WebGLSync | null = null;
  function draw() {
    renderer.render(scene, camera);
    pending = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
  }
  function render(m: Match, t: number, replay = false, intensity = 0) {
    if (pending) {
      if (gl.clientWaitSync(pending, 0, 0) === gl.TIMEOUT_EXPIRED) return;
      gl.deleteSync(pending);
      pending = null;
    }
    const dt = Math.min(0.1, t - previous);
    adapt(t);
    if (m.phase === "walkout") {
      entering = true;
      ref(m, t);
      camera.fov =
        Math.max(46, (Math.atan(0.55 / camera.aspect) * 360) / Math.PI) +
        (m.age >= duration * 2
          ? 17 *
            (1 - T.MathUtils.smoothstep(m.age, duration * 2 + 0.9, filmLength))
          : 0);
      camera.updateProjectionMatrix();
      show.update(m.age, m.age, camera);
      stadium.update(t, camera);
      draw();
      return;
    }
    if (entering) {
      entering = false;
      show.update(filmLength, t, camera);
      resize();
    }

    const count = m.phase === "count" || m.phase === "replay",
      intro = m.phase === "intro";
    camera.position.set(0, count ? 4.25 : 3.35, count ? 7.8 : 7.25);
    camera.lookAt(0, 1.24, 0);
    if (m.phase === "break") {
      camera.position.set(0, 3.62, 8.6);
      camera.lookAt(0, 1.1, 0);
    }
    const live = m.phase === "fight" || count;
    flex(live ? m.players : [], t);
    if (live) {
      const [a, b] = m.players;
      const x = (a.x + b.x) * 0.5,
        z = (a.z + b.z) * 0.5;
      const separation = relative(a, b).d;
      const pull = Math.max(
        0,
        ((separation - 3) * 0.8) / Math.min(camera.aspect, 1.55),
      );
      orbit = ringsideYaw(a, b, orbit, dt);
      // Look over the near ropes when the exchange moves to the apron.
      const near = Math.max(Math.abs(x), Math.abs(z));
      altitude = T.MathUtils.damp(
        altitude,
        T.MathUtils.smoothstep(near, 1.6, 4),
        6,
        dt,
      );
      camera.position.set(
        x + Math.sin(orbit) * (7.3 + pull),
        4.25 + 3.1 * altitude + pull + (count ? 0.6 : 0),
        z + Math.cos(orbit) * (7.3 + pull),
      );
      camera.lookAt(x, 1.18, z);
      if (replay) {
        const yaw = orbit - 0.28;
        camera.position.set(
          x + Math.sin(yaw) * 5.7,
          3.4 + 2 * altitude,
          z + Math.cos(yaw) * 5.7,
        );
        camera.lookAt(x, 1.15, z);
      }
    }
    if (!live) {
      orbit = 0;
      altitude = 0;
    }
    const final = m.phase === "winner";
    const move = final ? T.MathUtils.smoothstep(m.age, 1.65, 2.6) : 0;
    shower(final ? m.age : -1, m.winner);
    if (final) {
      camera.position.set(0, 3.55, 7.65 - move * 0.65);
      camera.lookAt(0, 1.49, 0);
    }
    ref(m, t, orbit);
    show.corners.forEach(({ bot, shadows, coach }, i) => {
      const fallen = count && m.down === i;
      const fall =
        fallen && m.phase === "replay"
          ? 1
          : fallen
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
                ? p.slip > 0
                  ? "Dodge right"
                  : p.slip < 0
                    ? "Dodge left"
                    : "Pull back"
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
      if (live) {
        const toward = relative(p, m.players[1 - i]),
          yaw = Math.atan2(toward.x, toward.z);
        const side = i ? -1 : 1;
        const extension =
          reach * Math.min(0.46, Math.max(0, (toward.d - 1.4) * 0.65));
        bot.root.position.set(
          side * (p.x + extension * toward.x),
          0,
          side * (p.z + extension * toward.z),
        );
        bot.root.rotation.y = yaw - i * Math.PI - side * 0.12;
        const speed = Math.min(1, Math.hypot(p.vx, p.vz) / 2.6);
        if (
          !count &&
          (!a || a === "Block" || a === "Jab" || a === "Cross" || a === "Dodge")
        ) {
          const phase = p.travel * 5.6;
          const advance = (p.vx * toward.x + p.vz * toward.z) / 3;
          const lateral = (p.vx * toward.z - p.vz * toward.x) / 3;
          bot.athlete.position.y -= 0.048 * speed * Math.abs(Math.sin(phase));
          bot.body.rotation.z -= lateral * 0.095;
          for (const limb of [bot.left, bot.right]) {
            const step = Math.sin(phase) * limb.side;
            const lift = Math.max(0, Math.cos(phase) * limb.side) * speed;
            limb.upper.rotation.x -= step * advance * 0.33 + lift * 0.35;
            limb.upper.rotation.z += step * lateral * 0.29;
            limb.lower.rotation.x += lift * 0.55;
            limb.foot.rotation.x += step * advance * 0.33 - lift * 0.2;
          }
        }
      }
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
      const coaching = m.phase === "break";
      coach.root.position.set(
        coaching ? -3.73 : 1.44,
        coaching ? 0 : -1.115,
        coaching ? 0.12 : -6.37,
      );
      coach.root.rotation.y = coaching ? 1.57 : -0.9;
      shadows[1].position.copy(coach.root.position).y += 0.012;
      coach.head.rotation.y = coaching ? 0.15 * Math.sin(t * 3) : -0.3;
      coach.left.shoulder.rotation.set(
        coaching ? -1.13 : 0,
        0,
        coaching ? 0.36 : 2.1 + 0.24 * Math.sin(t * 7),
      );
      coach.left.elbow.rotation.x = coaching
        ? -0.85 + 0.49 * Math.sin(t * 7)
        : -0.54;
      if (coaching) {
        bot.root.rotation.y = -1.35;
        bot.head.rotation.x = 0.16 + 0.09 * Math.sin(t * 5);
      }
    });
    stadium.update(t, camera, intensity);
    draw();
  }
  return {
    render,
    resize,
    get yaw() {
      return orbit;
    },
    dispose() {
      if (pending) gl.deleteSync(pending);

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
