import * as T from "three";
import { apartment } from "./apartment";
import { mount } from "./stage";

export function create(canvas: HTMLCanvasElement) {
  return mount(canvas, (scene, camera) => {
    camera.position.set(0, 7.5, 16);
    camera.lookAt(0, 0, 0);
    const local = apartment(false), remote = apartment(true);
    scene.add(local.home, remote.home);
    const cable = new T.CatmullRomCurve3([
      new T.Vector3(-2.7,-.38,1), new T.Vector3(-1,1.8,1),
      new T.Vector3(.2,1.08,1), new T.Vector3(1.2,.88,1), new T.Vector3(2.55,1.46,.85),
    ]);
    const wire = new T.Mesh(new T.TubeGeometry(cable,72,.047,8,false),new T.MeshStandardMaterial({color:0xffae0a}));
    scene.add(wire);
    const signals = [0xff4240,0xffc220,0xff4240].map(color => {
      const dot = new T.Mesh(new T.SphereGeometry(.13,16,12),new T.MeshStandardMaterial({color}));
      wire.add(dot);
      return dot;
    });
    let split = 0, joined = 1, elapsed = 5;
    function cheer() { elapsed = 0; }
    canvas.addEventListener("cheer", cheer);
    return {
      frame(time, delta, reduced) {
        const mode = Number(canvas.dataset.mode);
        const t = reduced ? 0 : time;
        const ease = reduced ? 1 : 1 - Math.exp(-6 * delta);
        split += (Number(mode > 0) - split) * ease;
        joined += (Number(mode !== 1) - joined) * ease;
        elapsed += delta;
        const cheer = reduced ? 0 : Math.min(1, elapsed / 1.35);
        const scale = .99 - .39 * split;
        local.home.scale.setScalar(scale);
        local.home.position.set(-2.27*split, -1.55-.63*split, 0);
        local.home.rotation.y = -.64 + .15*split + .062*Math.sin(t*.6);
        remote.home.visible = split > .01;
        remote.home.scale.setScalar(.6*split);
        remote.home.position.set(2.24, .27+3*(1-split), 0);
        remote.home.rotation.y = .52 + .052*Math.cos(t*.65);
        wire.visible = split > .6;
        wire.scale.setScalar(Math.max(.01, (split-.6)*2.5));
        signals.forEach((dot,i) => dot.position.copy(cable.getPointAt((t*.4+i/3)%1)));
        local.update(t,joined,cheer);
        if (remote.home.visible) remote.update(t+.7,joined,cheer);
      },
      dispose() { canvas.removeEventListener("cheer", cheer); },
    };
  });
}
