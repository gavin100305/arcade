import * as T from "three";
import { apartment } from "./apartment";
import { mount } from "./stage";

export function create(canvas: HTMLCanvasElement) {
  return mount(canvas, (scene, camera) => {
    camera.position.set(0, 7.5, 16);
    camera.lookAt(0, 0, 0);
    const local = apartment(false), remote = apartment(true);
    scene.add(local.home, remote.home);
    // Sample the two moving roof fixtures in world space. The signal
    // travels in the open space above the walls, clear of both players.
    const arc = new T.CubicBezierCurve3();
    const dots = new T.InstancedMesh(new T.SphereGeometry(1,10,8),new T.MeshBasicMaterial(),28);
    const resting = new T.Color(0xe39122), pulse = new T.Color(0xff4937);
    const matrix = new T.Matrix4(), point = new T.Vector3(), color = new T.Color();
    dots.frustumCulled = false;
    scene.add(dots);
    function connect(t: number, split: number) {
      dots.visible = split > .92;
      local.aerial.visible = remote.aerial.visible = split > .8;
      if (!dots.visible) return;
      local.beacon.getWorldPosition(arc.v0);
      remote.beacon.getWorldPosition(arc.v3);
      arc.v1.copy(arc.v0).add(new T.Vector3(.02,1.9,0));
      arc.v2.copy(arc.v3).add(new T.Vector3(-1.1,1,0));
      arc.updateArcLengths();
      for (let i=0;i<dots.count;i++) {
        const u = (i+1)/(dots.count+1);
        const intensity = Math.max(0,1-Math.abs(u-(.5-.5*Math.cos(t*1.9)))*9);
        const size = (.029+.029*intensity)*Math.min(1,(split-.92)*13);
        arc.getPointAt(u,point);
        dots.setMatrixAt(i,matrix.makeScale(size,size,size).setPosition(point));
        dots.setColorAt(i,color.copy(resting).lerp(pulse,intensity));
      }
      dots.instanceMatrix.needsUpdate = true;
      dots.instanceColor!.needsUpdate = true;
    }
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
        connect(t,split);
        local.update(t,joined,cheer);
        if (remote.home.visible) remote.update(t+.7,joined,cheer);
      },
      dispose() { canvas.removeEventListener("cheer", cheer); dots.dispose(); },
    };
  });
}
