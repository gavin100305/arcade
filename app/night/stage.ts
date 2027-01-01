import * as T from "three";

export type Stage = {
  frame: (time: number, delta: number, reduced: boolean) => void;
  dispose?: () => void;
};

export function mount(canvas: HTMLCanvasElement, build: (scene: T.Scene, camera: T.OrthographicCamera) => Stage) {
  const tv = canvas.hasAttribute("data-greeters");
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(tv ? 1 : Math.min(window.devicePixelRatio, 1.65));
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-5, 5, 4, -4, .1, 65);
  const key = new T.DirectionalLight(0xffedda, 2.35);
  key.position.set(-4, 8, 5);
  const rim = new T.DirectionalLight(0xfff3d8, 2);
  rim.position.set(4, 4, -5);
  scene.add(key, rim, new T.HemisphereLight(0xfffaff, 0xffd1b1, 1.56));
  const stage = build(scene, camera);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let frame = 0, previous = 0, time = 0, visible = false;
  function render(now: number) {
    frame = 0;
    if (!visible || document.hidden) return;
    // The final hero beat is stacked behind the opening characters.
    if (canvas.hasAttribute("data-hero") && getComputedStyle(canvas.parentElement!).opacity === "0") return;
    if (tv && now - previous < 1000/25 && !reduced.matches) { draw(); return; }
    const delta = Math.min(.05, (now - previous) / 1000);
    previous = now;
    time += delta;
    stage.frame(time, delta, reduced.matches);
    renderer.render(scene, camera);
    if (!canvas.dataset.ready) canvas.dataset.ready = "true";
    if (!reduced.matches) draw();
  }
  function draw() {
    if (!frame) frame = requestAnimationFrame(render);
  }
  const view = new IntersectionObserver(entries => {
    // A fast scroll can queue both an exit and a re-entry in the same frame.
    const entry = entries[entries.length - 1];
    visible = entry.isIntersecting;
    draw();
  });
  view.observe(canvas);
  const resize = new ResizeObserver(() => {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    if (tv) renderer.setPixelRatio(Math.min(1,Math.sqrt(600000/(w*h))));
    renderer.setSize(w, h, false);
    const width = Math.max(10, 8 * w / h);
    camera.left = -width / 2;
    camera.right = width / 2;
    camera.top = width / 2 * h / w;
    camera.bottom = -camera.top;
    camera.updateProjectionMatrix();
    draw();
  });
  resize.observe(canvas);
  reduced.addEventListener("change", draw);
  document.addEventListener("visibilitychange", draw);
  canvas.addEventListener("redraw", draw);
  return () => {
    view.disconnect();
    resize.disconnect();
    document.removeEventListener("visibilitychange", draw);
    reduced.removeEventListener("change", draw);
    canvas.removeEventListener("redraw", draw);
    cancelAnimationFrame(frame);
    stage.dispose?.();
    scene.traverse(node => {
      if (node instanceof T.Mesh) {
        node.geometry.dispose();
        for (const material of [node.material].flat()) {
          material.map?.dispose();
          material.dispose();
        }
      }
    });
    renderer.dispose();
  };
}

export function shadow(parent: T.Object3D, x: number, y: number, z: number, w: number, d: number, opacity = .42) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext("2d")!;
  const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, "#27100d");
  grad.addColorStop(.58, "#2a1215ad");
  grad.addColorStop(1, "#27100d00");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const plane = new T.Mesh(new T.PlaneGeometry(w, d), new T.MeshBasicMaterial({
    map: new T.CanvasTexture(canvas), transparent: true, depthWrite: false, opacity,
  }));
  plane.position.set(x, y, z);
  plane.rotation.x = -Math.PI / 2;
  parent.add(plane);
  return plane;
}
