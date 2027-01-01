import * as T from "three";
import { coaster, turf } from "./coaster";
import { bulbs } from "./marquee";
import { rides } from "./rides";
import { mount, shadow } from "./stage";

export function create(canvas: HTMLCanvasElement) {
  return mount(canvas, (scene, camera) => {
    camera.position.set(0, 9, 30);
    camera.lookAt(0, 0, 0);
    const park = new T.Group();
    const screenUp = new T.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
    scene.add(park);
    shadow(park, 0, -4.38, 0, 25.8, 12, 0.46);
    const base = new T.Mesh(
      new T.CylinderGeometry(1, 0.98, 0.42, 80),
      new T.MeshStandardMaterial({ color: 0x17665e }),
    );
    base.position.y = -3.91;
    base.scale.set(11.36, 1, 5.18);
    park.add(base);
    const lawn = new T.Mesh(new T.CircleGeometry(1, 80), new T.MeshStandardMaterial({ map: turf() }));
    lawn.scale.set(11.36, 5.18, 1);
    lawn.rotation.x = -Math.PI / 2;
    lawn.position.y = -3.695;
    park.add(lawn);

    const trim = bulbs(park, 73, 0.058, (i) => {
      const a = (i - 36) * 0.034;
      return [11.28 * Math.sin(a), -3.91, 5.15 * Math.cos(a)];
    });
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
        trim.frame(reduced ? 0 : t);
        animate.frame(reduced ? 0 : t, rise * 2);
      },
      dispose() {
        events.abort();
        race.dispose();
        trim.dispose();
        animate.dispose();
      },
    };
  });
}
