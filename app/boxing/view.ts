import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { arena } from "./arena";
import {duration,matchup,walkout} from "./walkout";
export function mount(
  canvas: HTMLCanvasElement,
  playback: { paused: boolean;seek:number|null; progress:(time:number,name:string)=>void },
) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(1.6, devicePixelRatio));
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(46, 1, 0.08, 80);
  const stadium = arena(scene);
  const ids=matchup(new URLSearchParams(location.search).get("fighter"));
 const show=walkout(scene,stadium,ids);
 const controls = new OrbitControls(camera, canvas);
  camera.position.set(8.4, 7.65, 9.6);
  controls.target.set(0, 0.7, 0);
  controls.enablePan = false;
  controls.minDistance = 7;
  controls.maxDistance = 14.5;
  controls.minPolarAngle = 0.44;
  controls.maxPolarAngle = 1.13;
  controls.autoRotateSpeed = 0.48;
  controls.enableDamping = true;
  let touring = !matchMedia("(prefers-reduced-motion: reduce)").matches;
  controls.addEventListener("start", () => {
    touring = false;
  });
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = Math.max(
      46,
      (2 * Math.atan(0.55 / camera.aspect) * 180) / Math.PI,
    );
    camera.updateProjectionMatrix();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  let elapsed=-1, time = 0,
    last = performance.now();
  renderer.setAnimationLoop((now) => {
    const delta = Math.min(0.08, (now - last) / 1000);
    last = now;
    if (!playback.paused) time += delta;
    if(playback.seek!==null){elapsed=playback.seek;playback.seek=null}
    else if(!playback.paused&&elapsed>=0)elapsed+=delta;
    const live=elapsed>=0&&elapsed<duration*2;
    if(!live&&!controls.enabled){camera.position.set(7.7,5.7,4.2);controls.target.set(0,1.15,0)}
    controls.enabled=!live;
    if(!live){
    controls.autoRotate = touring && !playback.paused;
    controls.update(delta);
    }
    show.update(elapsed,time,camera);
    playback.progress(elapsed,ids[Math.floor(elapsed/duration)]??"");
    stadium.update(time, camera);
    renderer.render(scene, camera);
  });
  return () => {
    renderer.setAnimationLoop(null);
    observer.disconnect();
    controls.dispose();
    show.dispose();stadium.dispose();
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
