import * as T from "three";
import { motionClip } from "../characters/clip";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { buildRobot, type Sport } from "../characters/robot";
import { pose, type Settings } from "../characters/pose";

export type View = {
  players: Record<Sport, Settings>;
  selected: Sport;
  duo: boolean;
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
  const bots = { racing: buildRobot("racing"), boxing: buildRobot("boxing") };
  scene.add(sky, key, fill, rim, bots.racing.root, bots.boxing.root);
  let view = initial;
  let time = 0,
    frame = 0,
    last = 0;
  const sports = ["racing", "boxing"] as const;
  function draw(now: number) {
    frame = 0;
    const playing =
      !view.paused && sports.some((s) => bots[s].root.visible && view.players[s].motion !== "Portrait");
    if (playing && last) time += Math.min((now - last) / 1000, 0.05);
    last = playing ? now : 0;
    for (const s of sports) if (bots[s].root.visible) pose(bots[s], view.players[s], time);
    renderer.render(scene, camera);
    if (playing) request();
  }
  function request() {
    if (!frame) frame = requestAnimationFrame(draw);
  }
  controls.addEventListener("change", request);
  function reset() {
    const distance = Math.max(6.75, (view.duo ? 10.7 : 4.7) / camera.aspect);
    controls.maxDistance = distance * 1.8;
    controls.target.set(0, 1.36, 0);
    camera.position.set(0, 1.36 + distance * 0.1, distance);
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
    const changed = next.duo !== view.duo;
    view = next;
    for (const sport of sports) {
      const robot = bots[sport],
        player = view.players[sport];
      robot.root.visible = view.duo || sport === view.selected;
      robot.root.position.x = view.duo ? (sport === "racing" ? -1.34 : 1.34) : 0;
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
    joints: bots.racing.joints.map((j) => j.name),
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
        link.download = name + ".glb";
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
      bots.racing.dispose();
      bots.boxing.dispose();
      key.shadow.dispose();
      renderer.dispose();
    },
  };
}
