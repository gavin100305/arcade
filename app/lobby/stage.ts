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
  const spark = new T.OctahedronGeometry(.075);
  const gold = new T.MeshBasicMaterial({ color:0xffb71b, toneMapped:false });
  const pearl = new T.MeshBasicMaterial({ color:0xfff6ce, toneMapped:false });
  function actor(person: Seat, swap = false) {
    const avatar = person.bot ?? person.profile?.avatar ?? "wave";
    const robot = buildRobot(avatar);
    const settings = defaults(avatar);
    settings.face = person.profile?.expression ?? "Calm";
    const stand = pedestal(!!robot.kart);
    stand.ready(!!person.ready);
    const burst = new T.Group();
    if (swap) for (let i=0; i<14; i++) burst.add(new T.Mesh(spark, i%3 ? gold : pearl));
    scene.add(robot.root,stand.base,burst);
    return { burst, swap, robot, stand, settings, person, angle:0, arrivedAt: null as number | null, until: performance.now() + 1850 };
  }
  const actors = new Map<string, ReturnType<typeof actor>>();
  let frame = 0, last = -Infinity, span = 0;
  const size = new T.Vector2();
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.getSize(size);
    if (size.x !== w || size.y !== h) renderer.setSize(w,h,false);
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
    for (const member of actors.values()) {
      const {robot,stand,settings,person,until,angle} = member;
      // Time the entrance from the first rendered frame, after model loading.
      // Polls and ready changes reuse this actor and never restart its entrance.
      member.arrivedAt ??= now + Math.min(i, 3) * 45;
      if (reduced.matches) member.arrivedAt = now - 900;
      const elapsed = now - member.arrivedAt;
      const deck = member.swap ? 1 : T.MathUtils.smoothstep(elapsed, 0, 220);
      const arrival = T.MathUtils.smoothstep(elapsed, 55, 440);
      const settle = Math.sin(arrival * Math.PI);
      const pop = T.MathUtils.smoothstep(elapsed, 0, 320);
      const bounce = Math.sin(Math.PI * T.MathUtils.smoothstep(elapsed, 320, 540));
      const size = (robot.kart ? .69 : 1) * (member.swap ? pop + .065 * bounce : .76 + .24 * arrival);
      stand.base.scale.set(deck, deck, deck);
      robot.root.scale.setScalar(size);
      robot.root.position.y = member.swap ? .42 * settle : .12 * (1 - arrival) + .18 * settle;
      const t = reduced.matches ? 0 : now/1000+i*.72;
      const side = (i+.5)/actors.size-.5;
      const waving = !reduced.matches && until > now;
      settings.motion = waving ? "Wave" : "Idle";
      settings.face = waving || person.ready ? "Happy" : person.profile?.expression ?? "Calm";
      pose(robot,settings,t);
      stand.base.position.x = robot.root.position.x = span * side;
      const burst = member.burst;
      burst.visible = member.swap && elapsed > 0 && elapsed < 800;
      if (burst.visible) {
        burst.position.x = robot.root.position.x;
        const progress = elapsed / 800;
        burst.children.forEach((star, index) => {
          const theta = index * 2.4 + progress;
          const radius = (.6 + .88 * Math.sqrt(progress)) * (robot.kart ? 1.1 : 1);
          star.position.set(Math.cos(theta)*radius, .1 + progress*(6 + index%4) - 7*progress**2, Math.sin(theta)*radius);
          star.rotation.set(.3, theta, theta*2);
          const scale = Math.sin(Math.PI * progress);
          star.scale.set(scale, scale*1.85, scale);
        });
      }
      robot.root.rotation.y = angle - side*.65 + Math.sin(t*1.45)*.095
        + (i % 2 ? 1 : -1) * (member.swap ? 2.4 : .68) * (1 - arrival);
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
      // Reinsert retained actors in the same order as the HTML labels after grouping.
      const previous = new Map(actors);
      actors.clear();
      for (const person of people) {
        const a = previous.get(person.id);
        if (!a || a.person.bot !== person.bot || (!person.bot && a.person.profile?.avatar !== person.profile?.avatar)) {
          actors.set(person.id, actor(person, !!a));
        } else {
          previous.delete(person.id);
          actors.set(person.id, a);
          if (a.person.wave !== person.wave || (!a.person.ready && person.ready)) a.until = performance.now()+2200;
          a.stand.ready(!!person.ready);
          a.person = person;
        }
      }
      for (const a of previous.values()) {
        scene.remove(a.robot.root, a.stand.base, a.burst);
        a.robot.dispose();
        a.stand.dispose();
      }
      resize();
    },
    dispose() {
      observer.disconnect();
      reduced.removeEventListener("change",request);
      cancelAnimationFrame(frame);
      for (const a of actors.values()) { a.robot.dispose(); a.stand.dispose(); }
      spark.dispose(); gold.dispose(); pearl.dispose();
      renderer.dispose();
    },
  };
}
