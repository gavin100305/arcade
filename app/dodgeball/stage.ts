import { introTime, openingCamera, introduction } from "./intro";
import { confetti } from "../boxing/finale";
import { celebrations } from "../characters/celebrations";
import * as T from "three";
import { defaults, grip, pose } from "../characters/pose";
import { buildRobot } from "../characters/robot";
import { paint } from "../track/kit";
import { tvPixels } from "../tv/graphics";
import { renderScale } from "../render-scale";
import { ballRadius, craneCamera, gameCamera, introCamera, marks, type Length, type Formation } from "./court";
import { teams } from "./floor";
import { drawLabels, labels } from "./tags";
import { rise, carrying, crouch, hand, side, wind, type Rally } from "./rally";
import { buildVenue } from "./venue";

export const shots = ["Broadcast", "Floor", "Gold gate", "Crimson gate", "Crane"] as const;
export type Shot = (typeof shots)[number];
export type Athlete = (typeof import("../profile/guest").teams.Dodgeball)[number];
export type Setup = {
  tv?: boolean;
  reduced?: boolean;
  ids?: Athlete[];
  length: Length;
  formation: Formation;
  classic: boolean;
};

function contact() {
  return paint(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, "#271008aa");
    g.addColorStop(0.5, "#30140561");
    g.addColorStop(1, "#220a0000");
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  });
}

function stagePlayers(scene: T.Group, { length, classic, formation, ids }: Setup) {
  const shade = new T.MeshBasicMaterial({ map: contact(), transparent: true, depthWrite: false });
  const shadow = (x: number, z: number, w: number, d: number) => {
    const mesh = new T.Mesh(new T.PlaneGeometry(w, d), shade);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 0.009, z);
    scene.add(mesh);
    return mesh;
  };
  const positions = marks(length, formation);
  const bots = (ids ?? ([classic ? "dodgeball" : "dash", "orbit", "ember", "tank"] as const)).map((id, i) => {
    const bot = buildRobot(id);
    const { x, z } = positions[i];
    const team = i < 2 ? 0 : 1;
    bot.root.position.copy(positions[i]);
    bot.root.scale.setScalar(0.82);
    bot.root.rotation.y = Math.atan2(-x, Math.abs(x) * 0.38 - z * 0.13);
    const config = defaults(id);
    config.gear = "none";
    config.motion = "Idle";
    config.face = "Focused";
    const color = teams[team].color;
    // Identical armband and ground marker colors keep mixed suits legible.
    for (const arm of [bot.left, bot.right]) {
      const band = new T.Mesh(
        new T.CylinderGeometry(0.164, 0.164, 0.092, 16),
        new T.MeshStandardMaterial({ color }),
      );
      band.position.y = -0.23;
      arm.shoulder.add(band);
    }
    const base: T.Mesh[] = [shadow(x, z, 1.98, 1.3)];
    for (const [outer, inner, tint] of [
      [0.725, 0.595, "#281c1b"],
      [0.692, 0.625, color],
    ] as const) {
      const marker = new T.Mesh(new T.RingGeometry(inner, outer, 48), new T.MeshBasicMaterial({ color: tint }));
      marker.rotation.x = -Math.PI / 2;
      marker.position.set(x, outer > 0.7 ? 0.012 : 0.016, z);
      scene.add(marker);
      base.push(marker);
    }
    scene.add(bot.root);
    return { bot, config, base, id };
  });
  const balls = [-1, 1].map((side) => {
    const ball = new T.Group();
    const shell = new T.Mesh(
      new T.SphereGeometry(ballRadius, 32, 24),
      new T.MeshStandardMaterial({ color: 0xf52420, roughness: 0.46 }),
    );
    // A narrow dark silhouette keeps the red rubber legible on the red end zone.
    const outline = new T.Mesh(shell.geometry, new T.MeshBasicMaterial({ color: 0x571814, side: T.BackSide }));
    const rim = new T.Mesh(shell.geometry, new T.MeshBasicMaterial({ color: 0xfff6ce, side: T.BackSide }));
    ball.add(outline, rim);
    shell.castShadow = true;
    ball.add(shell);
    for (const angle of [-0.88, 0.88]) {
      const seam = new T.Mesh(
        new T.TorusGeometry(ballRadius, 0.008, 6, 48),
        new T.MeshStandardMaterial({ color: 0xffebbe }),
      );
      seam.rotation.set(angle, 0.68, 0.25);
      ball.add(seam);
    }
    ball.position.set(side * 0.58, ballRadius, side * 2.32);
    if (formation === "Contrast") {
      const red = positions[2];
      if (side < 0) ball.position.set(length / 2 - 1.3, ballRadius, 0.84);
      else ball.position.set(red.x, 1.93, red.z + 0.74);
    }
    scene.add(ball);
    const shade = shadow(ball.position.x, ball.position.z, 0.88, 0.69);
    shade.visible = ball.position.y === ballRadius && formation !== "Crossfire";
    return { ball, outline, rim, shade };
  });
  const target = new T.Vector3(),
    pole = new T.Vector3();
  function animate(time: number, live: boolean) {
    for (const { rim, outline } of balls) {
      outline.scale.setScalar(live ? 1.13 : 1.025);
      rim.scale.setScalar(live ? 1.31 : 1.04);
    }
    bots.forEach(({ bot, config }, i) => {
      const beat = time * 2.7 + i * 1.8;
      pose(bot, config, time + i * 0.75);
      const loaded = formation === "Crossfire" && i % 2 === 0;
      const side = i < 2 ? -1 : 1;
      const bend = 0.51 + 0.044 * Math.cos(beat);
      const stagger = 0.23 * side;
      bot.athlete.position.y =
        0.183 + (0.5 * Math.cos(bend + stagger) + 0.431 * Math.cos(bend - stagger)) * Math.cos(0.19);
      bot.body.rotation.set(0.26, side * (loaded ? 1.04 : 0.14), 0.04 * Math.sin(beat));
      bot.head.rotation.set(-0.2, -bot.body.rotation.y + 0.05 * Math.cos(beat * 0.47), 0);
      for (const limb of [bot.left, bot.right]) {
        limb.upper.rotation.set(-bend - stagger * limb.side, 0, 0.19 * limb.side, "ZXY");
        limb.lower.rotation.set(2 * bend, 0, 0);
        limb.foot.quaternion.copy(limb.lower.quaternion).premultiply(limb.upper.quaternion).invert();
        if (loaded && limb.side === side) {
          grip(limb, target.set(side * 1.04, 0.49, -0.21), pole.set(side, -1, -0.4));
          bot.body.localToWorld(balls[i / 2].ball.position.set(side * 1.23, 0.69, -0.25));
        } else {
          grip(
            limb,
            target.set(limb.side * 0.38, 0.12 + 0.04 * Math.sin(beat), 0.52 + limb.side * 0.06),
            pole.set(limb.side * 0.65, -1, 0),
          );
        }
      }
    });
  }
  function play(s: Rally) {
    bots.forEach(({ bot, base, config, id }, i) => {
      bot.root.visible = true;
      const p = s.players[i],
        w = wind(p),
        duck = crouch(p),
        k = side(i);
      const x = p.out ? k * (6.55 + (i % 2)) : p.x,
        z = p.out ? -8 : p.z;
      positions[i].set(x, 0, z);
      bot.root.position.copy(positions[i]);
      bot.root.rotation.y = p.out ? 0 : p.yaw;
      for (const o of base) {
        o.visible = !p.out;
        if (o === base[1]) o.scale.setScalar(p.safe ? 1.36 : 1);
        o.position.x = x;
        o.position.z = z;
      }
      pose(bot, config, s.tick / 60 + i);
      const stride = Math.sin(p.stride * 3.7) * Math.min(1, Math.hypot(p.vx, p.vz) / 5);
      const bend = p.out ? 0.92 : 0.48 + 0.83 * duck + 0.13 * w;
      bot.athlete.position.y = p.out ? 1.06 : 0.183 + 0.931 * Math.cos(bend) + rise(p) / 0.82;
      bot.body.rotation.set(p.out ? 0.08 : 0.24 + 0.78 * duck, k * 0.7 * w, -0.07 * stride);
      bot.head.rotation.set(-0.18, -k * 0.6 * w, 0);
      if (id === "dash") bot.body.rotation.x += w * 0.18;
      if (id === "orbit") bot.head.rotation.z = w * k * 0.36;
      if (id === "ember") bot.body.rotation.z += w * k * 0.25;
      if (id === "tank") bot.body.rotation.x -= w * 0.21;
      if (id === "dodgeball") bot.head.rotation.x += w * 0.29;
      const hold = carrying(s, i);
      for (const limb of [bot.left, bot.right]) {
        const sign = limb.side;
        limb.upper.rotation.set(p.out ? -1.48 : -bend + sign * (0.46 * stride - 0.17 * k), 0, 0.21 * sign);
        limb.lower.rotation.set(p.out ? 1.45 : 2 * bend, 0, 0);
        limb.foot.quaternion.copy(limb.lower.quaternion).premultiply(limb.upper.quaternion).invert();
        const active = !p.out && (p.action === "catch" || p.action === "block" || (hold && sign === k));
        if (active) {
          const h = hand(p);
          bot.body.worldToLocal(target.set(h.x, h.y, h.z));
          target.sub(limb.shoulder.position);
          target.setLength(Math.max(0.08, target.length() - 0.32)).add(limb.shoulder.position);
        } else target.set(sign * 0.43, 0.05 + 0.14 * stride * sign, 0.51 - 0.13 * stride * sign);
        grip(limb, target, pole.set(sign * 0.6, -1, 0));
      }
    });
    balls.forEach(({ ball, shade, rim, outline }, i) => {
      const b = s.balls[i];
      rim.scale.setScalar(1.31);
      outline.scale.setScalar(1.13);
      ball.position.set(b.x, b.y, b.z);
      ball.rotation.set(b.z * 3, 0, -b.x * 3);
      ball.visible = !b.dead;
      shade.visible = true;
      shade.position.set(b.x, 0.009, b.z);
      shade.scale.setScalar(1 + b.y * 0.32);
    });
  }
  function winners(s: Rally, t: number, portrait: boolean) {
    balls.forEach(({ ball, shade }) => {
      ball.visible = shade.visible = false;
    });
    bots.forEach(({ bot, config, base }, i) => {
      bot.root.visible = s.winner < 0 || Math.floor(i / 2) === s.winner;
      base.forEach((o) => (o.visible = false));
      if (!bot.root.visible) return;
      const x = s.winner < 0 ? (i - 1.5) * 1.22 : (i % 2 ? 1 : -1) * 0.98;
      bot.root.position.set(x, 0, 0);
      bot.root.rotation.y = (portrait ? 0 : 0.33) - x * 0.1;
      base[0].visible = true;
      base[0].position.set(x, 0.009, 0);
      pose(bot, { ...config, face: "Happy", motion: s.winner < 0 ? "Wave" : celebrations[[0, 1, 1, 0][i]] }, t);
    });
  }
  return {
    play,
    winners,
    intro: (t: number) => introduction(t, bots, balls),
    animate,
    positions,
    balls: balls.map(({ ball }) => ball.position),
  };
}

function disposeTree(tree: T.Object3D) {
  const materials = new Set<T.Material>();
  tree.traverse((o) => {
    if (o instanceof T.Sprite) materials.add(o.material);
    if (o instanceof T.Mesh || o instanceof T.Points) {
      o.geometry.dispose();
      if (o instanceof T.InstancedMesh) o.dispose();
      if (Array.isArray(o.material)) o.material.forEach((m) => materials.add(m));
      else materials.add(o.material);
    }
  });
  materials.forEach((m) => {
    if ("map" in m && m.map instanceof T.Texture) m.map.dispose();
    m.dispose();
  });
}
export function stage(
  canvas: HTMLCanvasElement | OffscreenCanvas,
  setup: Setup,
  overlay?: HTMLCanvasElement,
  size?: { width: number; height: number; ratio: number },
) {
  const pixels = setup.tv ? tvPixels : 2300000;
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: !setup.tv,
    alpha: false,
    powerPreference: "high-performance",
  });
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(40, 1, 0.06, 110);
  const { roof, light } = buildVenue(scene, setup.length);
  const paper = confetti(scene);
  paper(-1, 0);
  const actors = new T.Group();
  scene.add(actors);
  let players = stagePlayers(actors, setup);
  let dirty = true,
    full = true;
  function restage(formation: Formation, classic: boolean) {
    if (setup.formation === formation && setup.classic === classic) return;
    disposeTree(actors);
    actors.clear();
    setup = { length: setup.length, formation, classic };
    players = stagePlayers(actors, setup);
    dirty = true;
  }
  const scale = renderScale();
  const broadcast = new T.PerspectiveCamera();

  light.castShadow = true;
  light.shadow.mapSize.setScalar(setup.tv ? 512 : 1024);
  Object.assign(light.shadow.camera, { left: -14, right: 14, top: 13, bottom: -13, near: 0.2, far: 36 });
  light.shadow.camera.updateProjectionMatrix();
  light.shadow.bias = -0.0006;
  light.shadow.normalBias = 0.022;
  light.shadow.intensity = 0.56;
  renderer.shadowMap.type = T.PCFShadowMap;
  let width = 0,
    height = 0;
  function resize() {
    width = Math.max(size?.width ?? (canvas as HTMLCanvasElement).clientWidth, 1);
    height = Math.max(size?.height ?? (canvas as HTMLCanvasElement).clientHeight, 1);
    dirty = true;
    renderer.setPixelRatio(
      full
        ? scale.ratio(width, height, size?.ratio ?? window.devicePixelRatio, pixels)
        : 0.68 * Math.min(1, Math.sqrt(pixels / (width * height))),
    );
    renderer.setSize(width, height, false);
    gameCamera(broadcast, setup.length, width / height);
  }
  function draw(time: number, elapsed: number, shot: Shot, effects: boolean, dt: number, state?: Rally) {
    if (
      width !== (size?.width ?? (canvas as HTMLCanvasElement).clientWidth) ||
      height !== (size?.height ?? (canvas as HTMLCanvasElement).clientHeight) ||
      full !== effects ||
      (effects && scale.sample(dt))
    ) {
      full = effects;
      resize();
    }

    const crane = shot === "Crane" ? T.MathUtils.smoothstep(elapsed, 0, 3.6) : 0;
    const intro = state?.phase === "intro";
    const final = state?.phase === "finished";
    const live = !final && !intro && (shot === "Broadcast" || crane === 1);
    if (state) {
      players.play(state);
      dirty = true;
    } else players.animate(time, live);
    light.intensity = 1.78;
    paper(final && !setup.reduced && state.winner >= 0 ? state.age / 60 : -1, 0);
    if (final) {
      const portrait = width <= height;
      players.winners(state, setup.reduced ? 0 : state.age / 60, portrait);
      camera.aspect = width / height;
      camera.fov = portrait ? 51 : 38;
      const dist = Math.max(
        portrait ? 6.6 : 5.5,
        (portrait ? (state.winner < 0 ? 6.6 : 4.6) : state.winner < 0 ? 16.8 : 12.3) / camera.aspect,
      );
      const x = portrait ? 0 : dist * 0.168 * camera.aspect;
      camera.position.set(x, 1.62, dist);
      camera.lookAt(x, portrait ? 1.1 - dist * 0.225 : 1.12, 0);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
    } else if (intro) {
      const t = introTime(state.age, !!setup.reduced);
      players.intro(t);
      openingCamera(camera, broadcast, t);
      if (t < 3) light.intensity = 0.64 + 1.14 * T.MathUtils.smoothstep(t, 0.55, 2.6);
    } else if (shot === "Broadcast") gameCamera(camera, setup.length, width / height);
    else if (shot === "Crane") craneCamera(camera, broadcast, setup.length, crane);
    else introCamera(camera, setup.length, width / height, shot);
    roof.visible = camera.position.y < 10;
    const fog = scene.fog as T.Fog;
    fog.near = camera.position.length() + 7;
    fog.far = fog.near + 45;
    light.castShadow = effects;
    renderer.shadowMap.enabled = effects;
    renderer.render(scene, camera);
    if (overlay) {
      overlay.style.visibility = live ? "visible" : "hidden";
      if (live && dirty) {
        drawLabels(overlay, labels(camera, width, height, players.positions, players.balls));
        dirty = false;
      }
    }
  }
  return {
    draw,
    restage,
    dispose() {
      disposeTree(scene);
      light.shadow.dispose();
      renderer.dispose();
    },
  };
}
