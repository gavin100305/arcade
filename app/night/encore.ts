import { buildRobot } from "../characters/robot";
import { defaults, pose } from "../characters/pose";
import { mount, shadow } from "./stage";

export function create(canvas: HTMLCanvasElement) {
  return mount(canvas, (scene, camera) => {
    camera.position.set(0, 2, 15);
    camera.lookAt(0,0,0);
    // Read the link position once on entry, never in the animation loop.
    const footer = canvas.closest(".landing")?.querySelector("footer");
    const events = new AbortController();
    let target: number | null = null;
    function glance(event: Event) {
      if (event instanceof PointerEvent && event.pointerType === "touch") return;
      const link = event.target instanceof Element && event.target.closest("a,button");
      if (!link) return;
      const bounds = canvas.getBoundingClientRect();
      const item = link.getBoundingClientRect();
      target = (item.left + item.width / 2 - bounds.left) / bounds.width;
    }
    function reset() { target = null; }
    const options = { signal: events.signal };
    footer?.addEventListener("pointerover", glance, options);
    footer?.addEventListener("pointerout", reset, options);
    footer?.addEventListener("focusin", glance, options);
    footer?.addEventListener("focusout", reset, options);

    const friends = (["tank","wave","orbit"] as const).map((id,i) => {
      const bot = buildRobot(id);
      const settings = defaults(id);
      settings.gear = "none";
      settings.motion = i === 1 ? "Wave" : "Idle";
      settings.face = "Happy";
      bot.root.scale.setScalar(i === 1 ? 1.87 : 1.62);
      scene.add(bot.root);
      const x = (i-1)*3.05;
      const z = i === 1 ? -1 : 1;

      shadow(scene,x,-2.97,z,3.8,3.2,.62);
      let yaw = 0, tilt = 0;
      return (time: number, look: number, jump: number, blend: number) => {
        pose(bot, settings, time+i);
        const side = 1-i;
        bot.root.rotation.y = .28*side;
        bot.root.position.set(x,-2.95+jump*.68,z);
        const direction = target === null ? look * .45
          : Math.tanh((target - .5) * 2 - x / camera.right) * .64 - side * .18;
        yaw += (direction - yaw) * blend;
        tilt += ((target === null ? 0 : .31) - tilt) * blend;
        bot.head.rotation.y += yaw;
        bot.head.rotation.x = .18 + tilt - jump * .28;
        bot.body.rotation.z = -.21*side + yaw * .18;
        if (side !== 0) {
          for (const limb of [bot.left,bot.right]) {
            limb.shoulder.rotation.z = limb.side * (.46 + jump * 1.6);
            limb.elbow.rotation.x = -.76;
          }
        }
      };
    });
    let jumpTime = 1;
    return {
      dispose() { events.abort(); },
      frame(t, dt, reduced) {
        const look = Number(canvas.dataset.look);
        if (canvas.dataset.go) jumpTime = 0;
        delete canvas.dataset.go;
        jumpTime += dt;
        friends.forEach((play, i) => {
          const jump = Math.max(0, Math.sin(Math.min(1, jumpTime * 2.45 - i * .09) * Math.PI));
          play(reduced ? 0 : t, reduced ? 0 : look, reduced ? 0 : jump, reduced ? 0 : 1 - Math.exp(-10 * dt));
        });
      },
    };
  });
}
