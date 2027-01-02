import * as T from "three";
import { coaster } from "./coaster";
import { rides } from "./rides";
import { mount } from "./stage";

export function create(canvas: HTMLCanvasElement) {
  return mount(canvas, (scene, camera) => {
    camera.position.set(0, 9, 30);
    camera.lookAt(0, 0, 0);
    const park = new T.Group();
    const screenUp = new T.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
    scene.add(park);
    const race = coaster(park);
    const animate = rides(park);
    const container = canvas.parentElement!;
    const events = new AbortController();
    const options = { signal: events.signal };
    let turn = 0,
      boost = 0;
    container.addEventListener(
      "pointermove",
      (e) => {
        if (e.pointerType === "touch") return;
        const area = container.getBoundingClientRect();
        turn = ((e.clientX - area.left) / area.width - 0.5) * 0.14;
      },
      options,
    );
    container.addEventListener(
      "pointerleave",
      () => {
        turn = 0;
      },
      options,
    );
    container.addEventListener(
      "click",
      (event) => {
        if (event.target instanceof Element && event.target.closest(".footer-title")) boost = 1;
      },
      options,
    );
    return {
      frame(t, dt, reduced) {
        // Anchor the circuit at the bottom. A taller portrait frame gives the
        // rides room to rise beside the stacked links without stretching the karts.
        const scale = camera.right / 12.3;
        const rise = Math.max(0, camera.top / scale - 6.15);
        park.scale.setScalar(scale);
        park.position.copy(screenUp).multiplyScalar(-rise * scale);
        park.rotation.y = reduced ? 0 : T.MathUtils.damp(park.rotation.y, turn, 4, dt);
        race.advance(reduced ? 0 : dt * (1 + boost));
        boost = reduced ? 0 : Math.max(0, boost - dt);
        animate.frame(reduced ? 0 : t, rise * 2);
      },
      dispose() {
        events.abort();
        race.dispose();
        animate.dispose();
      },
    };
  });
}
