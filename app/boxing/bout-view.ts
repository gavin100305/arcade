import { knockdownPose, withdraw } from "./knockdown";
import { onTV, tvPixels } from "../tv/graphics";
import { renderScale } from "../render-scale";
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
import { extension, strikePhase, striking } from "./striking";
import { moveDuration } from "../characters/boxing";
import type { Match } from "./rules";

export function boutView(
  canvas: HTMLCanvasElement | OffscreenCanvas,
  ids: Boxer[],
  pixelRatio: number,
  tv = onTV(),
) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: !tv });
  const quality = renderScale();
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
    const density = quality.ratio(w, h, Math.min(1.5, pixelRatio), tv ? tvPixels : 1920 * 1080);
    renderer.setDrawingBufferSize(w, h, density);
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
  let entering = false;
  // Don't queue more scenes behind a saturated GPU. Continue processing
  // input and networking while the previous frame is still drawing.
  const gl = renderer.getContext() as WebGL2RenderingContext;
  let pending: WebGLSync | null = null;
  function draw() {
    renderer.render(scene, camera);
    pending = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
  }
  function render(m: Match, t: number, replayAge = -1, intensity = 0, contact = false) {
    if (pending) {
      // One contact frame may bypass a busy fence. The next normal
      // frame still waits for the new fence, bounding the GPU queue.
      if (!contact && gl.clientWaitSync(pending, 0, 0) === gl.TIMEOUT_EXPIRED) return;
      gl.deleteSync(pending);
      pending = null;
    }
    const dt = Math.min(0.1, t - previous);
    if (quality.sample(t - previous)) resize();
    previous = t;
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
        4.25 + 3.1 * altitude + pull + (count ? 0.6 * T.MathUtils.smoothstep(m.age, 0, 1.1) : 0),
        z + Math.cos(orbit) * (7.3 + pull),
      );
      camera.lookAt(x, 1.18, z);
      if (replayAge >= 0) {
        // Dolly along the line of action, rack down to the mat on the
        // follow-through and rise above the ropes near the apron.
        const pass = T.MathUtils.smoothstep(replayAge, 0, 3.25);
        const fall = count ? T.MathUtils.smoothstep(m.age, 0.08, 0.72) : 0;
        const yaw = orbit - 0.52 + pass * 0.95;
        const centerX = T.MathUtils.lerp(x, m.players[m.down].x, fall * 0.68);
        const centerZ = T.MathUtils.lerp(z, m.players[m.down].z, fall * 0.68);
        const radius = 5.05 + pull - Math.sin(pass * Math.PI) * 1.05;
        camera.position.set(
          centerX + Math.sin(yaw) * radius,
          2.15 + 3.8 * altitude + 1.7 * fall,
          centerZ + Math.cos(yaw) * radius,
        );
        camera.lookAt(centerX, 1.72 - 0.83 * fall, centerZ);
        camera.rotateZ(0.038 * Math.sin(pass * Math.PI * 2));
      } else if (count) {
        const down = m.players[m.down];
        const close = T.MathUtils.smoothstep(m.age, 0.52, 2.56) *
          (down.downs === 1 ? 1 - T.MathUtils.smoothstep(m.age, 3.96, 5.65) : 1);
        const yaw = orbit + close * 0.37;
        camera.position.lerp(new T.Vector3(
          down.x + Math.sin(yaw) * 5.2,
          3.4 + altitude * 3.9,
          down.z + Math.cos(yaw) * 5.2,
        ), close);
        camera.lookAt(T.MathUtils.lerp(x, down.x, close), 1.18 - 0.35 * close,
          T.MathUtils.lerp(z, down.z, close));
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
      const p = m.players[i],
        a = p.action;
      const progress = a ? strikePhase(a, p.elapsed) : 0;
      const reach = a ? extension(a, p.elapsed) : 0;
      const distance = intro
        ? 1.88 - 0.87 * T.MathUtils.smoothstep(m.age, 2.2, 3)
        : m.phase === "break"
          ? 2.45
          : 1.01;

      const opts = settings[i];
      opts.motion = "Idle";
      opts.face = fallen && m.age < 0.4 ? "Surprised" : "Focused";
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

      bot.root.position.set(-distance, 0, 0);
      bot.root.rotation.set(0, Math.PI * (i ? 0.55 : 0.45), 0);
      if (live) {
        const toward = relative(p, m.players[1 - i]);
        const side = i ? -1 : 1;
        const shift =
          a === "Kick" || a === "Slam"
            ? reach * Math.min(0.46, Math.max(0, (toward.d - 1.4) * 0.65))
            : 0;
        bot.root.position.set(
          side * (p.x + shift * toward.x),
          0,
          side * (p.z + shift * toward.z),
        );
        const other = m.players[1 - i];
        const age = m.phase === "replay" ? 10.5 : m.age;
        striking(bot, p, other, 60 - m.seconds + (count ? age : 0), i);
        if (fallen) knockdownPose(bot, p, other, age);
        else if (count) withdraw(bot, p, age, other.downs === 1);
      }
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
