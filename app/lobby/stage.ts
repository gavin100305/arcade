import * as T from "three";
import { pedestal } from "./pedestal";
import { buildRobot } from "../characters/robot";
import { defaults, pose } from "../characters/pose";
import type { Seat } from "@/lib/pairing/lobby";

export function createLineup(canvas: HTMLCanvasElement) {
  const renderer = new T.WebGLRenderer({canvas, alpha:true, antialias:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
  renderer.toneMapping = T.ACESFilmicToneMapping;
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-5,5,2,-2,.1,80);
  camera.position.set(0,3.5,16);
  camera.lookAt(0,1.48,0);
  const key = new T.DirectionalLight(0xfff6df,2.5);
  key.position.set(-4,7,5);
  const rim = new T.DirectionalLight(0xffedd1,3);
  rim.position.set(5,4,-4);
  scene.add(key, rim, new T.HemisphereLight(0xffffff,0xbb8065,1.85));
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  function actor(person: Seat) {
    const avatar = person.profile?.avatar ?? "wave";
    const robot = buildRobot(avatar);
    const settings = defaults(avatar);
    settings.face = person.profile?.expression ?? "Calm";
    const stand = pedestal(!!robot.kart);
    stand.ready(!!person.ready);
    scene.add(robot.root,stand.base);
    return { robot, stand, settings, person, angle:0, until: performance.now() + 1850 };
  }
  const actors = new Map<string, ReturnType<typeof actor>>();
  let frame = 0, last = -Infinity, span = 0;
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w,h,false);
    const height = Math.max(4.2, actors.size * 3.18 * h/w);
    span = height*w/h;
    camera.left = -span/2;
    camera.right = span/2;
    // Keep the bots on their floor marks when a crowded lineup needs a wider view.
    camera.top = height * .79 - 1.47;
    camera.bottom = camera.top - height;
    camera.updateProjectionMatrix();
    request();
  }
  function request() {
    if (!frame) frame = requestAnimationFrame(render);
  }
  function render(now: number) {
    frame = 0;
    if (!reduced.matches) request();
    if (!reduced.matches && now-last < 32) return;
    last = now;
    let i = 0;
    for (const {robot,stand,settings,person,until,angle} of actors.values()) {
      const t = reduced.matches ? 0 : now/1000+i*.72;
      const side = (i+.5)/actors.size-.5;
      const waving = !reduced.matches && until > now;
      settings.motion = reduced.matches ? "Portrait" : waving ? "Wave" : "Idle";
      settings.face = waving || person.ready ? "Happy" : person.profile?.expression ?? "Calm";
      pose(robot,settings,t);
      stand.base.position.x = robot.root.position.x = span * side;
      robot.root.rotation.y = angle - side*.65 + Math.sin(t*1.45)*.095;
      if (robot.kart) {
        robot.root.scale.setScalar(.69);
      }
      i++;
    }
    renderer.render(scene,camera);
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  reduced.addEventListener("change",request);
  return {
    rotate(id:string, degrees:number) {
      const actor = actors.get(id);
      if (!actor) return;
      actor.angle = T.MathUtils.degToRad(degrees);
      request();
    },
    update(people: Seat[]) {
      for (const [id,a] of actors) {
        if (!people.some(person => person.id === id)) {
          a.robot.dispose();
          a.stand.dispose();
          scene.remove(a.robot.root,a.stand.base);
          actors.delete(id);
        }
      }
      for (const person of people) {
        const a = actors.get(person.id);
        if (!a) actors.set(person.id,actor(person));
        else {
          if (a.person.wave !== person.wave || (!a.person.ready && person.ready)) a.until = performance.now()+2200;
          a.stand.ready(!!person.ready);
          a.person = person;
        }
      }
      resize();
    },
    dispose() {
      observer.disconnect();
      reduced.removeEventListener("change",request);
      cancelAnimationFrame(frame);
      for (const a of actors.values()) { a.robot.dispose(); a.stand.dispose(); }
      renderer.dispose();
    },
  };
}
