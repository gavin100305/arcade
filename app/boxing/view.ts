import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { arena } from "./arena";
import { score } from "./score";
import { duration, filmLength } from "./timing";
import { matchup, walkout } from "./walkout";
export function mount(
  canvas: HTMLCanvasElement,
  playback: {
    paused: boolean;
    seek: number | null;
    progress: (time: number, name: string) => void;
  },
) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(1.6, devicePixelRatio));
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(46, 1, 0.08, 80);
  const stadium = arena(scene);
  const ids = matchup(new URLSearchParams(location.search).get("fighter"));
  const show = walkout(scene, stadium, ids);
  const music = score();
  const enable = () => music.unlock();
  window.addEventListener("click", enable);
  const controls = new OrbitControls(camera, canvas);
  camera.position.set(10.4, 6.85, 12.3);
  controls.target.set(0, 0.7, 0);
  controls.enablePan = false;
  controls.minDistance = 7;
  controls.maxDistance = 23;
  controls.minPolarAngle = 0.44;
  controls.maxPolarAngle = 1.13;
  controls.autoRotateSpeed = 0.48;
  controls.enableDamping = true;
  let touring = !matchMedia("(prefers-reduced-motion: reduce)").matches;
  controls.addEventListener("start", () => {
    touring = false;
  });
  let dirty = true;
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    dirty = true;
    camera.aspect = w / h;
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  let elapsed = -1,
    time = 0,
    last = performance.now();

  controls.addEventListener("change", () => {
    dirty = true;
  });
  renderer.setAnimationLoop((now) => {
    const delta = Math.max(0, Math.min(0.25, (now - last) / 1000));
    last = now;
    if (!playback.paused) time += delta;
    if (playback.seek !== null) {
      dirty = true;
      elapsed = playback.seek;
      playback.seek = null;
    } else if (!playback.paused && elapsed >= 0) elapsed += delta;
    const live = elapsed >= 0 && elapsed < filmLength;
    if (!live && !controls.enabled) {
      camera.position.set(-7.7, 5.7, 4.2);
      controls.target.set(0, 1.15, 0);
    }
    controls.enabled = !live;
    if (!live) {
      controls.autoRotate = touring && !playback.paused;
      controls.update(delta);
    }
    if (!dirty && playback.paused) return;
    dirty = false;
    music.update(elapsed, playback.paused);
    const fov = Math.max(
      46,
      (2 * Math.atan(0.55 / camera.aspect) * 180) / Math.PI,
    );
    camera.fov =
      fov +
      (elapsed >= 2 * duration && live
        ? 17 *
          (1 - T.MathUtils.smoothstep(elapsed, 2 * duration + 0.9, filmLength))
        : 0);
    camera.updateProjectionMatrix();
    show.update(elapsed, time, camera);
    playback.progress(
      elapsed,
      ids[Math.floor(elapsed / duration)] ?? (live ? "Face-off" : ""),
    );
    stadium.update(time, camera);
    renderer.render(scene, camera);
  });
  return () => {
    renderer.setAnimationLoop(null);
    observer.disconnect();
    controls.dispose();
    window.removeEventListener("click", enable);
    music.dispose();
    show.dispose();
    stadium.dispose();
    scene.traverse((node) => {
      if (node instanceof T.Mesh || node instanceof T.Sprite) {
        node.geometry.dispose();
        node.material.map?.dispose();
        node.material.dispose();
        if (node instanceof T.InstancedMesh) node.dispose();
      }
    });
    renderer.dispose();
  };
}
