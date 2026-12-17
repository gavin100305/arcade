import { isCelebration } from "../characters/celebrations";
import * as T from "three";
import { diveSide, isDive, isKeeper } from "../characters/penalties";
import { isKart } from "../characters/kart";
import { motionClip } from "../characters/clip";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { buildRobot, type Robot, type Sport } from "../characters/robot";
import { pose, type Settings } from "../characters/pose";

export type View = {
  players: Record<Sport, Settings>;
  selected: Sport;
  duo: boolean;
  pair: [Sport, Sport];
  light: "Studio" | "Soft" | "Rim";
  paused: boolean;
};

export function createStage(canvas: HTMLCanvasElement, initial: View) {
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(30, 1, 0.05, 80);
  const controls = new OrbitControls(camera, canvas);
  controls.enablePan = false;
  controls.minDistance = 2;
  controls.maxPolarAngle = Math.PI * 0.92;
  const sky = new T.HemisphereLight(0xffffff, 0x846154, 1.68);
  const key = new T.DirectionalLight(0xfff8eb, 2.45);
  key.position.set(-4, 8, 5);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -7, right: 7, top: 5, bottom: -5, near: 0.1, far: 23 });
  key.shadow.normalBias = 0.025;
  const fill = new T.DirectionalLight(0xffe6c1, 1.4);
  fill.position.set(4, 3, -5);
  const rim = new T.DirectionalLight(0xffffff, 2.4);
  rim.position.set(4, 4, -3);
  // Soft contact shadows sit on the studio floor, outside exported vehicles.
  const surface = document.createElement("canvas");
  surface.width = surface.height = 128;
  const ctx = surface.getContext("2d")!;
  const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, "#180e09b0");
  gradient.addColorStop(0.55, "#180e0966");
  gradient.addColorStop(1, "#180e0900");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  const shadowMap = new T.CanvasTexture(surface);
  const shade = new T.MeshBasicMaterial({ map: shadowMap, transparent: true, depthWrite: false });
  const ground = new T.PlaneGeometry(1, 1);
  const floor = new T.Group();
  function shadow(x: number, z: number, w: number, d: number) {
    const patch = new T.Mesh(ground, shade);
    patch.position.set(x, 0.001, z);
    patch.rotation.x = -Math.PI / 2;
    patch.scale.set(w, d, 1);
    floor.add(patch);
  }
  shadow(0, 0, 3.7, 4.6);
  for (const side of [-1, 1]) for (const z of [-0.94, 0.94]) shadow(side * 1.04, z, 0.82, 0.95);
  floor.name = "Floor";
  function disposeRobot(robot: Robot) {
    robot.root.getObjectByName("Floor")?.removeFromParent();
    robot.root.getObjectByName("KeeperShadow")?.removeFromParent();
    robot.dispose();
  }
  const bots = new Map<Sport, Robot>();
  scene.add(sky, key, fill, rim);
  function visible(view: View) {
    return view.duo ? view.pair : [view.selected];
  }
  // Reserve space on the side of each save, even when both keepers dive inward.
  function framing(state: View) {
    const lanes = visible(state).map((sport) => {
      const { motion, penalty, gear, courtMove } = state.players[sport];
      if (gear === "dodgeball" && motion === "Action") {
        const side = courtMove === "Dodge left" ? -1 : courtMove === "Dodge right" ? 1 : 0;
        return { side: side * 0.52, jump: courtMove === "Jump throw", width: side ? 4.05 : 3.15 };
      }
      const dive = motion === "Action" && isKeeper(sport) && isDive(penalty) ? penalty : null;
      const side = dive ? diveSide(dive) : 0;
      return { side, jump: dive === "Jump save", width: side ? 5.15 : 2.68 };
    });
    const width = lanes.reduce((sum, lane) => sum + lane.width, 0);
    let edge = -width / 2;
    const positions = lanes.map((lane) => {
      const x = edge + lane.width / 2 - lane.side * 1.23;
      edge += lane.width;
      return x;
    });
    return { width, positions, jump: lanes.some((lane) => lane.jump) };
  }
  let view = initial;
  let time = 0,
    frame = 0,
    last = 0;

  function draw(now: number) {
    frame = 0;
    const playing = !view.paused && visible(view).some((s) => view.players[s].motion !== "Portrait");
    if (playing && last) time += Math.min((now - last) / 1000, 0.05);
    last = playing ? now : 0;
    for (const [s, bot] of bots) {
      pose(bot, view.players[s], time);
      const contact = bot.root.getObjectByName("KeeperShadow");
      if (contact) {
        const { x } = bot.athlete.position;
        const tilt = Math.sin(bot.athlete.rotation.z);
        contact.position.x = x - tilt * 0.38;
        contact.scale.set(1.75 + Math.abs(tilt) * 1.6, 1.05, 1);
      }
    }
    renderer.render(scene, camera);
    if (playing) request();
  }
  function request() {
    if (!frame) frame = requestAnimationFrame(draw);
  }
  controls.addEventListener("change", request);
  function reset(chase = false) {
    if (isKart(view.selected)) {
      const distance = Math.max(6.65, (view.duo ? 14 : 7.9) / camera.aspect);
      controls.maxDistance = distance * 2;
      controls.target.set(0, 1.06, 0);
      camera.position.set(
        view.duo || chase ? 0 : -distance * 0.64,
        1.06 + distance * (chase ? 0.44 : 0.35),
        distance * (chase ? -1 : view.duo ? 1 : 0.82),
      );
      controls.update();
      request();
      return;
    }
    // Leave room for the overhead greeting and the ball at full arm extension.
    const { width, jump } = framing(view);
    const distance = Math.max(jump ? 9.25 : 7.15, (width * 2.25 + 0.42) / camera.aspect);
    controls.maxDistance = distance * 1.8;
    const center = jump ? 1.98 : 1.46;
    controls.target.set(0, center, 0);
    camera.position.set(0, center + distance * 0.1, distance);
    controls.update();
    request();
  }
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    reset();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  function update(next: View) {
    const before = framing(view);
    const after = framing(next);
    const changed = next.duo !== view.duo || isKart(view.selected) !== isKart(next.selected)
      || before.width !== after.width || before.jump !== after.jump;
    const player = next.players[next.selected];
    const previous = view.players[next.selected];
    if ((isCelebration(player.motion) || ["boxing", "football", "bowling", "dodgeball"].includes(player.gear)) &&
        (player.move !== previous.move || player.motion !== previous.motion ||
         player.penalty !== previous.penalty || player.delivery !== previous.delivery ||
         player.courtMove !== previous.courtMove)) {
      time = 0;
      last = 0;
    }
    view = next;
    const active = visible(view);
    for (const [s, bot] of bots) {
      if (active.includes(s)) continue;
      scene.remove(bot.root);
      disposeRobot(bot);
      bots.delete(s);
    }
    for (const sport of active) {
      let robot = bots.get(sport);
      if (!robot) {
        robot = buildRobot(sport);
        if (robot.kart) robot.root.add(floor.clone());
        if (isKeeper(sport)) {
          const contact = floor.children[0].clone();
          contact.name = "KeeperShadow";
          robot.root.add(contact);
        }
        bots.set(sport, robot);
        scene.add(robot.root);
      }
      const player = view.players[sport];
      const side = view.duo ? (sport === view.pair[0] ? -1 : 1) : 0;
      robot.root.position.x = robot.kart ? side * 1.9 : after.positions[active.indexOf(sport)];
      robot.root.rotation.y = robot.kart ? -side * 0.48 : 0;
      robot.accent.color.set(player.color);
      if (robot.root.userData.number !== player.number) {
        robot.setNumber(player.number);
        robot.root.userData.number = player.number;
      }
    }
    const soft = view.light === "Soft",
      back = view.light === "Rim";
    sky.intensity = soft ? 2.8 : back ? 0.85 : 1.68;
    key.intensity = soft ? 1.35 : back ? 1.5 : 2.45;
    rim.intensity = soft ? 0.6 : back ? 6 : 2.4;
    if (changed) reset();
    request();
  }
  update(initial);
  resize();
  return {
    update,
    reset,
    joints: bots.get(initial.selected)!.joints.map((j) => j.name),
    zoom(factor: number) {
      const v = camera.position.sub(controls.target);
      v.setLength(T.MathUtils.clamp(v.length() * factor, controls.minDistance, controls.maxDistance));
      camera.position.add(controls.target);
      controls.update();
    },
    async download() {
      const selected = view.selected;
      const settings = view.players[selected];
      const snapshot = buildRobot(selected);
      snapshot.accent.color.set(settings.color);
      snapshot.setNumber(settings.number);
      const model = snapshot.root;
      model.userData.number = settings.number;
      try {
        pose(snapshot, settings, time);
        const animations = motionClip(snapshot, settings);
        pose(snapshot, settings, time);
        const name = model.name + "-" + model.userData.number;
        const { GLTFExporter } = await import("three/addons/exporters/GLTFExporter.js");
        const data = await new GLTFExporter().parseAsync(model, { binary: true, trs: true, animations });
        const link = document.createElement("a");
        link.href = URL.createObjectURL(new Blob([data as ArrayBuffer], { type: "model/gltf-binary" }));
        const suffix = (isCelebration(settings.motion) || ["boxing", "football", "bowling", "dodgeball"].includes(settings.gear)) && animations.length ? "-" + animations[0].name.replaceAll(" ", "-") : "";
        link.download = name + suffix + ".glb";
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 10000);
      } finally {
        snapshot.dispose();
      }
    },
    dispose() {
      observer.disconnect();
      cancelAnimationFrame(frame);
      controls.dispose();
      bots.forEach(disposeRobot);
      ground.dispose();
      shade.dispose();
      shadowMap.dispose();
      key.shadow.dispose();
      renderer.dispose();
    },
  };
}
