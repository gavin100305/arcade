import * as T from "three";
import { buildRobot } from "../characters/robot";
import { defaults, pose } from "../characters/pose";
import { penaltyPose, type Penalty } from "../characters/penalties";
import { celebrations } from "../characters/celebrations";
import { stadium } from "./stadium";
import { onTV, tvPixels } from "../tv/graphics";
import { renderScale } from "../render-scale";
import { teams, type Avatar } from "../profile/guest";
import { clamp, reach, radius, sample, score, simulate, step, type Aim, type Shootout } from "./kick";

export type Phase = "intro" | "choose" | "live" | "replay" | "result";
export type Frame = { board: Shootout; phase: Phase; age: number; t: number; reduced: boolean };
const V = T.Vector3;
export const strike = 1.38;
function player(scene: T.Scene, id: Avatar) {
  const bot = buildRobot(id),
    config = defaults(id);
  config.gear = "none";
  config.motion = "Idle";
  config.face = "Focused";
  const root = bot.root;
  root.scale.setScalar(0.73);
  const shadow = new T.Mesh(
    new T.CircleGeometry(1, 24),
    new T.MeshBasicMaterial({ color: 0x091629, transparent: true, opacity: 0.4, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.set(0.58, 0.32, 1);
  scene.add(root, shadow);
  function set(x: number, z: number, yaw: number, t: number) {
    root.visible = shadow.visible = true;
    root.position.set(x, 0.016, z);
    root.rotation.y = yaw;
    shadow.position.set(x, 0.02, z);
    config.motion = "Idle";
    config.face = "Focused";
    pose(bot, config, t);
  }
  return { set, bot, root, config, shadow };
}
// The collision envelope is shared by all kits. Fit each rig to the specific
// save once, then ease into that contact through the last part of the dive.
export function saveOffset(root: T.Object3D, ball: T.Vector3) {
  root.updateMatrixWorld(true);
  const nearest = new V(),
    point = new V(),
    triangle = new T.Triangle();
  const bounds = new T.Box3();
  let best = Infinity;
  root.traverseVisible((part) => {
    if (!(part instanceof T.Mesh) || part.material.transparent) return;
    const mesh: T.BufferGeometry = part.geometry;
    if (!mesh.boundingBox) mesh.computeBoundingBox();
    // A box can reject distant limbs but its empty corners cannot stop a shot.
    if (bounds.copy(mesh.boundingBox!).applyMatrix4(part.matrixWorld).distanceToPoint(ball) >= best) return;
    const positions = mesh.getAttribute("position"),
      indices = mesh.index;
    const count = indices?.count ?? positions.count;
    for (let i = 0; i < count; i += 3) {
      triangle.a.fromBufferAttribute(positions, indices ? indices.getX(i) : i).applyMatrix4(part.matrixWorld);
      triangle.b
        .fromBufferAttribute(positions, indices ? indices.getX(i + 1) : i + 1)
        .applyMatrix4(part.matrixWorld);
      triangle.c
        .fromBufferAttribute(positions, indices ? indices.getX(i + 2) : i + 2)
        .applyMatrix4(part.matrixWorld);
      triangle.closestPointToPoint(ball, point);
      const distance = point.distanceTo(ball);
      if (distance < best) {
        best = distance;
        nearest.copy(point);
      }
    }
  });
  const gap = best;
  return ball
    .clone()
    .sub(nearest)
    .multiplyScalar(gap > radius * 0.72 ? 1 - (radius * 0.72) / gap : 0);
}
export function positionKeeper(
  bot: ReturnType<typeof buildRobot>,
  aim: Aim | undefined,
  at: number,
  contact: number,
) {
  const stretch = aim && Math.abs(aim.x) > 0.66;
  const high = aim && aim.y > 1.15;
  const dive: Penalty = !aim
    ? "Low save"
    : !stretch
      ? high
        ? "High catch"
        : "Low save"
      : aim.x < 0
        ? high
          ? "Dive left"
          : "Low dive left"
        : high
          ? "Dive right"
          : "Low dive right";
  const phaseDive = clamp((at + 0.16) / (contact + 0.16)) * 0.4 + clamp((at - contact) / 1.14) * 0.54;
  penaltyPose(bot, dive, phaseDive, false, true);
  if (!aim || at <= -0.16) return;
  const hand = reach(aim, Math.min(at, contact)),
    recover = clamp((at - contact - 0.18) / 0.91);
  const l = bot.left.hand.localToWorld(new V(0, -0.12, 0));
  l.lerp(bot.right.hand.localToWorld(new V(0, -0.12, 0)), 0.5);
  const weight = clamp((at + 0.16) / 0.23) * (1 - recover);
  bot.root.position.x += (hand.x - l.x) * weight;
  bot.root.position.y += Math.max(stretch ? -0.45 : -0.08, hand.y - l.y) * weight;
}

export function replayTime(age: number, impact: number) {
  // For a long rebound, slow down the decisive goal-line moment.
  return Math.max(-0.23, impact - 1.05) + age * 0.34;
}
export function createMatch(canvas: HTMLCanvasElement, ids: Avatar[]) {
  const tv = onTV();
  const renderer = new T.WebGLRenderer({ canvas, antialias: !tv });
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(44, 1, 0.04, 1100);
  const arena = stadium(scene),
    quality = renderScale();
  const players = ids.map((id) => player(scene, id)),
    ref = player(scene, "wave");
  ref.bot.accent.color.setHex(0x44ffad);
  const extras = teams.Penalties.filter((id) => !ids.includes(id))
    .slice(0, 2)
    .map((id) => player(scene, id));
  players[0].bot.equipBall("football");
  const ball = players[0].bot.football.clone();
  ball.scale.setScalar(0.11 / 0.34);
  scene.add(ball);
  const shadow = players[0].shadow.clone();
  shadow.scale.set(0.16, 0.11, 1);
  scene.add(shadow);
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    camera.aspect = w / h;
    renderer.setDrawingBufferSize(w, h, quality.ratio(w, h, Math.min(devicePixelRatio, 1.55), tv ? tvPixels : 1800000));
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  let correction: T.Vector3 | undefined;
  let last = 0,
    key = "",
    flight: ReturnType<typeof simulate> | undefined;
  function view(eye: T.Vector3, target: T.Vector3, fov = 44) {
    camera.fov = Math.max(
      fov,
      (2 * Math.atan((Math.tan((fov * Math.PI) / 360) * 1.43) / camera.aspect) * 180) / Math.PI,
    );
    camera.position.copy(eye);
    camera.lookAt(target);
    camera.updateProjectionMatrix();
  }
  function draw({ board, phase, age, t, reduced }: Frame) {
    if (quality.sample(t - last)) resize();
    last = t;
    const intro = phase === "intro",
      replay = phase === "replay",
      end = phase === "result",
      turn = board.turn % 2;
    const play = board.last;
    const next = play ? board.turn + JSON.stringify(play) : "";
    if (key !== next) {
      correction = undefined;
      key = next;
      flight = play ? simulate(play.shot, play.dive) : undefined;
    }
    const shot = players[turn],
      keeper = players[1 - turn];
    const time =
      phase === "live"
        ? age - strike
        : replay
          ? replayTime(age, flight?.impact ?? 0)
          : end
            ? 2 + age
            : -strike;
    const reveal = !!flight && time >= flight.impact;
    const points = score(reveal ? board.results : board.results.slice(0, board.turn));
    arena.board(reveal && play && !end ? play.result.toUpperCase() : points.join("   •   "));
    const lining = intro && age >= 4;
    const line = clamp((age - 4) / 2.55);
    extras.forEach((a, i) => {
      a.root.visible = a.shadow.visible = lining;
      if (lining) a.set((i ? 1 : -1) * 2.8, 18 + line * 3.5, 0, t);
    });
    ref.set(lining ? 0 : 5.8, lining ? 18 + line * 3.5 : 7, lining ? 0 : -1.95, t);
    ball.visible = shadow.visible = !lining;
    if (lining) {
      players.forEach((a, i) => a.set(i ? 1.34 : -1.34, 18 + line * 3.5, 0, t));
      for (const a of [...players, ...extras, ref]) {
        for (const leg of [a.bot.left, a.bot.right]) {
          const swing = Math.sin(t * 9) * leg.side * clamp((1 - line) * 5);
          leg.upper.rotation.x = 0.44 * swing;
          leg.lower.rotation.x = 0.36 * Math.max(0, swing);
          leg.shoulder.rotation.x = -0.45 * swing;
        }
        if (line === 1 && players.includes(a)) {
          a.config.motion = "Wave";
          a.config.face = "Happy";
          pose(a.bot, a.config, t);
        }
      }
    } else {
      const run = clamp((time + strike) / strike);
      shot.set(0.22 + 0.64 * (1 - run), 11.48 + 1.4 * (1 - run), Math.PI, t);
      const style = play && Math.abs(play.shot.spin) > 0.3 ? "Curve" : "Power";
      penaltyPose(shot.bot, style, 0.16 + 0.408 * run + clamp(time / 1.08) * 0.205, false, false);
      shot.shadow.position.copy(shot.root.position).add(new V(0, 0.006, -0.73 * shot.bot.athlete.position.z));
      const aim = play?.dive;
      const contact =
        flight?.result === "Saved" ? flight.impact : flight ? Math.min(0.72, flight.impact) : 0.45;
      function defend(at: number) {
        // Keep the contact pose identical in real time and slow motion.
        keeper.set(0, 0.19, 0, at);
        positionKeeper(keeper.bot, aim, at, contact);
      }
      if (!correction && flight?.result === "Saved" && time > -0.16) {
        defend(contact);
        const hit = sample(flight.path, contact);
        correction = saveOffset(keeper.root, new V(hit.x, hit.y, hit.z));
      }
      defend(time);
      if (correction) {
        const weight =
          T.MathUtils.smoothstep(time, -0.1, contact) *
          (1 - T.MathUtils.smoothstep(time, contact + 0.08, contact + 0.75));
        keeper.root.position.addScaledVector(correction, weight);
      }
      keeper.shadow.position.x = keeper.root.position.x + 0.73 * keeper.bot.athlete.position.x;
      keeper.shadow.position.z = keeper.root.position.z;
    }
    const p = flight ? sample(flight.path, time) : { x: 0, y: 0.11, z: 11 };
    ball.position.set(p.x, p.y, p.z);
    ball.rotation.set(-Math.max(time, 0) * 25, (play?.shot.spin ?? 0) * Math.max(time, 0) * 18, 0);
    shadow.position.set(p.x, 0.012, p.z);
    const net = flight?.net;
    arena.ripple(net && flight ? flight.path[Math.round(net / step)] : undefined, time - (net || 0));
    if (intro && age < 2.15) {
      const u = age / 2.15;
      view(new V(-54 + u * 37, 24 + u * 23, -104 + u * 30), new V(0, 9, -13), 47);
    } else if (intro && age < 4) {
      const u = (age - 2.15) / 1.85;
      view(new V(26 - 17 * u, 36 - 18 * u, 57 - 27 * u), new V(0, 2, 7), 55);
    } else if (lining) {
      const close = age > 6.65;
      view(
        close ? new V(-2.9 + (age - 6.65) * 2.7, 1.21, 25.6) : new V(-2 + line * 2, 1.24, 26 + line * 4),
        new V(0, 1.04, 18 + line * 3.5),
        close ? 36 : 47,
      );
    } else if (end) {
      const index = board.winner ?? (play?.result === "Goal" ? turn : 1 - turn);
      const star = players[index];
      star.set(0, 10, 0, t);
      star.config.motion = celebrations[board.turn % celebrations.length];
      star.config.face = "Happy";
      pose(star.bot, star.config, age);
      players[1 - index].root.visible = players[1 - index].shadow.visible = false;
      ball.visible = shadow.visible = false;
      view(new V(reduced ? 0 : Math.sin(age * 0.5) * 1.3, 1.25, 14.5), new V(0, 0.85, 10), 39);
    } else if (replay) {
      const u = clamp((time + 0.23) / 0.8);
      view(
        new V((play && play.shot.x > 0 ? -1 : 1) * (5.7 - 1.6 * u), 1.24 + u * 1.6, 6.1 + u * 1.8),
        new V(p.x * 0.78, Math.max(0.74, p.y), clamp(p.z, 0, 11)),
        42,
      );
    } else {
      const u = reduced ? 0 : clamp((time + 1.38) / 2);
      view(new V(-1.65 + 0.55 * u, 2.7 + 0.4 * u, 21.4 - 2.4 * u), new V(0, 0.7, 6 - u * 3), 34);
    }
    arena.update(reduced ? 0 : t, camera, reveal ? 1 : 0);
    renderer.render(scene, camera);
  }
  return {
    draw,
    dispose() {
      observer.disconnect();
      arena.dispose();
      for (const a of [...players, ...extras, ref]) {
        a.root.removeFromParent();
        a.bot.dispose();
      }
      scene.remove(ball);
      const materials = new Set<T.Material>();
      scene.traverse((o) => {
        if (o instanceof T.Mesh || o instanceof T.Line || o instanceof T.Points) {
          o.geometry.dispose();
          if (o instanceof T.InstancedMesh) o.dispose();
          for (const m of Array.isArray(o.material) ? o.material : [o.material]) materials.add(m);
        }
      });
      for (const m of materials) {
        if ("map" in m && m.map instanceof T.Texture) m.map.dispose();
        m.dispose();
      }
      renderer.dispose();
    },
  };
}
