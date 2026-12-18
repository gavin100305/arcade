import * as T from "three";
import { buildRobot, roster, type Robot } from "../characters/robot";
import { defaults, pose } from "../characters/pose";
import { type Fighter, isFighter } from "../characters/boxing";
import { paint } from "../track/kit";
import { box, blue, red, ink, label } from "./ring";
import type { arena } from "./arena";

export type Boxer = Fighter | "boxing";
import { duration, filmLength } from "./timing";
export function matchup(id: string | null): [Boxer, Boxer] {
  const first = id && (isFighter(id) || id === "boxing") ? id : "king";
  return [first, first === "bandit" ? "lucky" : "bandit"];
}
const ramp = (t: number, a: number, b: number) =>
  T.MathUtils.clamp((t - a) / (b - a), 0, 1);
const ease = (t: number, a: number, b: number) =>
  T.MathUtils.smoothstep(t, a, b);

function trainer(color: number) {
  const bot = buildRobot("wave");
  bot.accent.color.setHex(color);
  bot.root.scale.setScalar(0.88);
  bot.setNumber("C");
  box(bot.head, 0.87, 0.19, 0.71, 0, 0.26, 0, ink, 0.08);
  box(bot.head, 0.82, 0.05, 0.38, 0, 0.2, 0.35, color, 0.025);
  for (const x of [-0.29, 0.29]) {
    box(bot.body, 0.15, 0.62, 0.15, x, 0.12, 0.28, 0xfff7e1, 0.05);
    box(bot.body, 0.15, 0.045, 0.155, x, -0.1, 0.28, color);
  }
  return bot;
}

// Articulate the hips, knees and ankles against the distance travelled.
function stride(bot: Robot, distance: number, weight: number, raise: number) {
  const angle = (distance * Math.PI) / 0.76;
  bot.athlete.rotation.set(0, 0.1 * Math.sin(angle) * weight, 0);
  bot.athlete.position.y = 1.114 - 0.07 * Math.sin(angle) ** 2 * weight;
  bot.body.rotation.y = -0.21 * Math.sin(angle) * weight;
  for (const limb of [bot.left, bot.right]) {
    const swing = limb.side * Math.sin(angle) * weight;
    const knee = 0.78 * Math.max(0, limb.side * Math.cos(angle)) * weight;
    limb.upper.rotation.set(-0.43 * swing - knee * 0.52, 0, 0.09 * limb.side);
    limb.lower.rotation.x = knee;
    limb.foot.rotation.x = -limb.upper.rotation.x - knee;
    limb.shoulder.rotation.set(
      -0.23 + 0.34 * swing,
      0,
      limb.side * (0.31 + raise * 1.96),
    );
    limb.elbow.rotation.set(-0.54 + raise * 0.3, 0, limb.side * raise * 0.31);
  }
}
function title(id: Boxer, color: string) {
  return paint(1024, 512, (c) => {
    c.fillStyle = color;
    c.fillRect(0, 0, 1024, 512);
    c.fillStyle = "#101127";
    c.fillRect(0, 54, 1024, 404);
    label(c, "★   " + roster[id].number + "   ★", 512, 151, 75, "#ffcd36");
    label(c, roster[id].name.toUpperCase(), 512, 316, 190);
  });
}

// Open the centre of the ropes only. The ties and posts stay fixed.
function gate(ropes: T.Mesh[]) {
  return ropes.map((rope, i) => {
    rope.geometry.dispose();
    const geo = (rope.geometry = new T.CylinderGeometry(
      0.045,
      0.045,
      7.88,
      12,
      64,
    ));
    const pos = geo.attributes.position,
      base = pos.clone();
    const offset = [-0.4, -0.79, -1.18, 1.61][i];
    let prev = -1;
    return (open: number) => {
      if (prev === open) return;
      prev = open;
      for (let j = 0; j < pos.count; j++) {
        const bend =
          1 - ease(Math.abs(base.getY(j)), i === 3 ? 0.38 : 0.86, 2.15);
        pos.setX(j, base.getX(j) + bend * open * offset);
      }
      pos.needsUpdate = true;
    };
  });
}
export function walkout(
  scene: T.Scene,
  stadium: ReturnType<typeof arena>,
  ids: Boxer[],
) {
  const shadow = paint(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, "#000b");
    g.addColorStop(1, "#0000");
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  });
  const mist = paint(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, "#fff9");
    g.addColorStop(1, "#fff0");
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  });
  const corners = ids.map((id, index) => {
    const s = index === 0 ? -1 : 1,
      color = index === 0 ? red : blue;
    const team = new T.Group();
    team.rotation.y = index * Math.PI;
    scene.add(team);
    const bot = buildRobot(id),
      coach = trainer(color);
    const settings = defaults(id),
      assistant = defaults("wave");
    assistant.motion = "Idle";
    assistant.face = "Happy";
    settings.face = "Focused";
    const shadows = [bot, coach].map((actor) => {
      const mesh = new T.Mesh(
        new T.PlaneGeometry(2.6, 1.35),
        new T.MeshBasicMaterial({
          map: shadow,
          transparent: true,
          depthWrite: false,
        }),
      );
      mesh.rotation.x = -Math.PI / 2;
      team.add(actor.root, mesh);
      return mesh;
    });
    const screen = title(id, index ? "#3876ff" : "#ed284a");
    const lights = new T.PointLight(0xffedde, 38, 8, 1.8);
    const rim = new T.PointLight(color, 22, 7, 1.8);
    rim.position.set(0, 1, -17.5);
    team.add(lights, rim);
    const smoke = Array.from({ length: 26 }, () => {
      const puff = new T.Sprite(
        new T.SpriteMaterial({
          map: mist,
          color,
          transparent: true,
          depthWrite: false,
          blending: T.AdditiveBlending,
        }),
      );
      team.add(puff);
      return puff;
    });
    const ropes = gate(stadium.ropes[index ? 0 : 2]);
    function frame(t: number, clock: number) {
      team.visible = t >= 0;
      const opening = ease(t, 7.45, 8.25) - ease(t, 9.1, 9.83);
      ropes.forEach((set) => set(opening));
      if (!team.visible) return;
      const walk = ramp(t, id === "king" ? 0.93 : 0.45, 6.4),
        steps = ramp(t, 6.4, 8),
        enter = ease(t, 8, 9.95);
      const z = -18 + 11.5 * walk + 2.08 * steps + 2.43 * enter;
      const climb = Array.from({ length: 4 }, (_, i) =>
        ease(steps * 4, i + 0.02, i + 0.88),
      ).reduce((a, b) => a + b, 0);
      const y = -1.115 + climb * 0.28;
      const moving = ease(t, 0.4, 0.81) - ease(t, 9.39, 9.94);
      const salute = ease(t, 0.27, 0.91) - ease(t, 3.4, 4);
      const swagger = Math.sin(t * 5) * salute;
      const poseTime = t - 9.95;
      settings.motion = poseTime >= 0 && poseTime < 1.91 ? "Action" : "Idle";
      pose(bot, settings, poseTime >= 0 && poseTime < 1.91 ? poseTime : clock);
      if (poseTime < 0) {
        stride(bot, z + 18, moving, id === "king" ? salute : 0);
        if (id === "bandit") {
          bot.body.rotation.z -= 0.24 * salute;
          bot.right.shoulder.rotation.set(-0.68, -0.25, -0.44);
          bot.right.elbow.rotation.x = -1.87;
          bot.body.rotation.y += 0.38 * swagger;
        } else if (id === "lucky") {
          bot.athlete.position.y += 0.22 * Math.abs(swagger);
          bot.left.shoulder.rotation.z += salute * 1.7;
        } else if (id === "rumble") {
          bot.body.rotation.y += 0.55 * swagger;
          for (const limb of [bot.left, bot.right])
            limb.shoulder.rotation.x -=
              salute * (1.02 + limb.side * swagger * 0.6);
        } else if (id === "boxing")
          bot.right.shoulder.rotation.z -= salute * 2.14;
        bot.head.rotation.y = 0.42 * Math.sin(t * 2) * moving;
        bot.body.rotation.x += opening * 0.23;
      }
      bot.root.position.set(-1.56 * enter, y, z);
      bot.root.rotation.y = 0.62 * enter;
      const progress = ramp(t, id === "king" ? 1.06 : 0.65, 7.95);
      pose(coach, assistant, clock);
      stride(coach, progress * 13, 1 - ease(t, 7.5, 8), 0);
      coach.root.position.set(
        1.45 + 0.23 * progress,
        -1.115,
        -19 + 13.51 * progress,
      );
      coach.root.rotation.y = -0.43 - progress * 0.47;
      const cue = ease(t, 5.65, 6.5) - ease(t, 8.7, 9.6);
      coach.head.rotation.y = -0.3;
      if (index === 0) {
        coach.left.shoulder.rotation.z += cue * 2.1;
        coach.left.elbow.rotation.z = 0.6 * cue;
      } else {
        coach.right.shoulder.rotation.x -= 1.4 * cue;
        coach.right.elbow.rotation.x -= 0.76 * cue;
      }
      if (t > 9.6) {
        coach.left.shoulder.rotation.z = 2.13 + 0.28 * Math.sin(clock * 6);
        coach.left.elbow.rotation.z = 0.6;
      }
      for (const [i, actor] of [bot, coach].entries())
        shadows[i].position.copy(actor.root.position).y += 0.012;
      lights.position.set(-1, 2.6, z + 2.35);
      lights.intensity = 40 * (1 - ease(t, 7, 10));
      smoke.forEach((p, i) => {
        const f = (i * 0.318 + clock * 0.38) % 1;
        p.position.set(
          (i % 2 ? 1 : -1) * (2 - f * 1.25),
          -1.2 + f * 2.65,
          -16.9 + Math.sin(i) * 0.7,
        );
        p.scale.setScalar(1.5 + f * 2);
        p.material.opacity = (1 - f) * 0.56;
      });
    }
    return { s, screen, frame, bot, coach, shadows };
  });
  function update(t: number, clock: number, camera: T.PerspectiveCamera) {
    corners.forEach((corner, i) => corner.frame(t - duration * i, clock));
    const active = corners[Math.floor(t / duration)];
    for (const screen of stadium.screens)
      screen.material.map = active?.screen ?? stadium.board;
    stadium.key.intensity = active ? 170 + 360 * ease(t % duration, 5, 8) : 530;
    if (!active) {
      if (t >= 2 * duration && t < filmLength) {
        const pull = ease(t, 2 * duration + 0.9, filmLength);
        camera.position.set(
          -3.48 - 4.22 * pull,
          1.83 + 3.87 * Math.sqrt(pull),
          2.73 + 1.47 * pull,
        );
        camera.lookAt(0, 1.15, 0);
      }
      return;
    }
    const u = t % duration,
      s = active.s;
    const z =
      18 - 11.5 * ramp(u, ids[0] === "king" && s === -1 ? 0.93 : 0.45, 6.4);
    if (u < 3.45) {
      camera.position.set(
        -s * (1.15 - 2.15 * ease(u, 0, 5.7)),
        1.06 - 0.66 * ease(u, 0, 4),
        s * (z - 5.55),
      );
      camera.lookAt(-s * 0.21, 0.09, s * z);
    } else if (u < 6.32) {
      camera.position.set(s * 2.05, 2.55, s * (z + 4.38));
      camera.lookAt(0, 0.16, s * (z - 0.85));
    } else if (u < 7.94) {
      camera.position.set(s * 4.55, 2.45, s * 6.14);
      camera.lookAt(
        -s * 0.42,
        0.61 + ease(u, 6.35, 8),
        s * (6.5 - 2.08 * ramp(u, 6.4, 8)),
      );
    } else if (u < 9.55) {
      camera.position.set(-s * 2.74, 2.94, s * 0.07);
      camera.lookAt(
        -s * 0.28,
        0.38 + ease(u, 6.35, 8),
        s * (6.5 - 3.97 * ramp(u, 6.32, 9.55)),
      );
    } else {
      camera.position.set(s * 0.12, 1.64, -s * (3.7 - 0.8 * ease(u, 9.55, 12)));
      camera.lookAt(s * 1.55, 1.32, s * 2);
    }
  }
  return {
    corners,
    update,
    dispose() {
      for (const corner of corners) corner.screen.dispose();
      stadium.board.dispose();
    },
  };
}
