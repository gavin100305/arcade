import * as T from "three";
import { defaults, pose } from "../characters/pose";
import { buildRobot } from "../characters/robot";
import { paint } from "../track/kit";
import { renderScale } from "../render-scale";
import { ballRadius, gameCamera, marks, type Length, type Formation } from "./court";
import { teams } from "./floor";
import { buildVenue } from "./venue";

export const shots = ["Broadcast", "Floor", "Gold gate", "Crimson gate", "Crane"] as const;
export type Shot = (typeof shots)[number];
export type Setup = { length: Length; formation: Formation; classic: boolean };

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

function playerTag(index: number) {
  const gold = index < 2;
  const map = paint(128, 128, (c) => {
    c.fillStyle = "#211b1a";
    c.strokeStyle = teams[gold ? 0 : 1].color;
    c.lineWidth = 9;
    c.beginPath();
    c.roundRect(9, 6, 110, 93, gold ? 46 : 17);
    c.fill();
    c.stroke();
    c.beginPath();
    c.moveTo(45, 100);
    c.lineTo(64, 123);
    c.lineTo(83, 100);
    c.fillStyle = c.strokeStyle;
    c.fill();
    c.fillStyle = "#fff";
    c.textAlign = "center";
    c.font = "900 62px Arial,sans-serif";
    c.fillText("P" + (index + 1), 64, 74);
  });
  const badge = new T.Sprite(new T.SpriteMaterial({ map, depthTest: false, depthWrite: false }));
  badge.renderOrder = 9;
  return badge;
}

function stagePlayers(scene: T.Scene, { length, classic, formation }: Setup) {
  const shade = new T.MeshBasicMaterial({ map: contact(), transparent: true, depthWrite: false });
  const shadow = (x: number, z: number, w: number, d: number) => {
    const mesh = new T.Mesh(new T.PlaneGeometry(w, d), shade);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 0.009, z);
    scene.add(mesh);
  };
  const positions = marks(length, formation);
  const bots = ([classic ? "dodgeball" : "dash", "orbit", "ember", "tank"] as const).map((id, i) => {
    const bot = buildRobot(id);
    const { x, z } = positions[i];
    const team = i < 2 ? 0 : 1;
    bot.root.position.copy(positions[i]);
    bot.root.scale.setScalar(0.82);
    bot.root.rotation.y = Math.atan2(-x, Math.abs(x) * 0.55 - z * 0.13);
    const config = defaults(id);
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
    shadow(x, z, 1.98, 1.3);
    for (const [outer, inner, tint] of [
      [0.725, 0.595, "#281c1b"],
      [0.692, 0.625, color],
    ] as const) {
      const marker = new T.Mesh(new T.RingGeometry(inner, outer, 48), new T.MeshBasicMaterial({ color: tint }));
      marker.rotation.x = -Math.PI / 2;
      marker.position.set(x, outer > 0.7 ? 0.012 : 0.016, z);
      scene.add(marker);
    }
    const badge = playerTag(i);
    badge.position.set(x, i === 1 ? 3.28 : 3.11, z);
    badge.scale.setScalar(0.7);
    scene.add(badge, bot.root);
    return { bot, config, badge };
  });
  const balls = [-1, 1].map((side) => {
    const ball = new T.Group();
    const shell = new T.Mesh(
      new T.SphereGeometry(ballRadius, 32, 24),
      new T.MeshStandardMaterial({ color: 0xf52420, roughness: 0.46 }),
    );
    // A narrow dark silhouette keeps the red rubber legible on the red end zone.
    const outline = new T.Mesh(shell.geometry, new T.MeshBasicMaterial({ color: 0x571814, side: T.BackSide }));
    outline.scale.setScalar(1.075);
    ball.add(outline);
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
    scene.add(ball);
    if (side > 0 || formation !== "Crossfire") shadow(ball.position.x, ball.position.z, 0.88, 0.69);
    return ball;
  });
  return (time: number, live: boolean) => {
    bots.forEach(({ bot, config, badge }, i) => {
      badge.visible = live;
      const beat = time * 2.7 + i * 1.8;
      pose(bot, config, time + i * 0.75);
      bot.dodgeball.visible = false;
      const bend = 0.24 + 0.033 * Math.cos(beat);
      bot.athlete.position.y = 1.114 - 0.931 * (1 - Math.cos(bend) * Math.cos(0.19));
      bot.body.rotation.x = 0.12;
      bot.head.rotation.x = -0.31;
      bot.head.rotation.y = 0.09 * Math.cos(beat * 0.47);
      for (const arm of [bot.left, bot.right]) {
        arm.upper.rotation.set(-bend, 0, 0.19 * arm.side);
        arm.lower.rotation.x = 2 * bend;
        arm.foot.rotation.set(-bend, 0, -0.19 * arm.side);
        arm.shoulder.rotation.set(-0.47 + 0.05 * Math.sin(beat), 0, arm.side * 0.54);
        arm.elbow.rotation.x = -0.85;
      }
      // A held rehearsal pose lets us inspect the throwing silhouette
      // alongside the second, still loose ball at every camera distance.
      if (formation === "Crossfire" && i === 0) {
        bot.body.rotation.y = -0.6;
        bot.head.rotation.y = 0.6;
        bot.right.shoulder.rotation.set(0.5, 0, -1.9);
        bot.right.elbow.rotation.x = -1.15;
        bot.left.shoulder.rotation.x = -1.24;
        bot.right.hand.localToWorld(balls[0].position.set(0, -0.34, 0.12));
      }
    });
  };
}

export function stage(canvas: HTMLCanvasElement, setup: Setup) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: "high-performance",
  });
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(40, 1, 0.06, 110);
  const { roof, light } = buildVenue(scene, setup.length);
  const players = stagePlayers(scene, setup);
  const scale = renderScale();
  const broadcast = new T.PerspectiveCamera();

  light.castShadow = true;
  light.shadow.mapSize.set(1024, 1024);
  Object.assign(light.shadow.camera, { left: -14, right: 14, top: 13, bottom: -13, near: 0.2, far: 36 });
  light.shadow.camera.updateProjectionMatrix();
  light.shadow.bias = -0.0006;
  light.shadow.normalBias = 0.022;
  light.shadow.intensity = 0.56;
  renderer.shadowMap.type = T.PCFShadowMap;
  const from = new T.Vector3(),
    look = new T.Vector3();
  let width = 0,
    height = 0;
  function resize() {
    width = Math.max(canvas.clientWidth, 1);
    height = Math.max(canvas.clientHeight, 1);
    renderer.setPixelRatio(scale.ratio(width, height, window.devicePixelRatio, 2300000));
    renderer.setSize(width, height, false);
    gameCamera(broadcast, setup.length, width / height);
  }
  function draw(time: number, elapsed: number, shot: Shot, effects: boolean, dt: number) {
    if (width !== canvas.clientWidth || height !== canvas.clientHeight || scale.sample(dt)) resize();

    const pitch = setup.length / 2;
    const crane = shot === "Crane" ? T.MathUtils.smoothstep(elapsed, 0, 3.6) : 0;
    const live = shot === "Broadcast" || crane === 1;
    players(time, live);
    if (live) gameCamera(camera, setup.length, width / height);
    else {
      camera.aspect = width / height;
      if (shot === "Floor") {
        from.set(2.45, 0.54, 3.67);
        look.set(-1.8, 1.04, 1.16);
        camera.fov = 51;
      } else if (shot === "Crane") {
        from.set(0, 1.25, 6.48).lerp(broadcast.position, crane);
        look.set(0, 1.24 * (1 - crane), 0);
        camera.fov = 67 - 43 * crane;
      } else {
        const s = shot === "Gold gate" ? -1 : 1;
        from.set(-s * 1.6, 1.07, 0);
        look.set(s * (pitch + 2), 2.45, 0);
        camera.fov = 48;
      }
      camera.position.copy(from);
      camera.lookAt(look);
      camera.updateProjectionMatrix();
    }
    roof.visible = camera.position.y < 10;
    const fog = scene.fog as T.Fog;
    fog.near = camera.position.length() + 7;
    fog.far = fog.near + 31;
    renderer.shadowMap.enabled = effects;
    renderer.render(scene, camera);
  }
  return {
    draw,
    dispose() {
      const materials = new Set<T.Material>();
      scene.traverse((o) => {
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
      light.shadow.dispose();
      renderer.dispose();
    },
  };
}
