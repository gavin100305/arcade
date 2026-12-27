import { buildRobot } from "../characters/robot";
import { defaults, pose } from "../characters/pose";
import { mount, shadow } from "./stage";
import { cast, moves, offset } from "./cast";

export function create(canvas: HTMLCanvasElement) {
  return mount(canvas, (scene, camera) => {
    camera.position.set(0, 1.6, 16);
    camera.lookAt(0, 0, 0);
    const players = cast.map((id, i) => {
      const bot = buildRobot(id);
      const settings = defaults(id);
      const contact = shadow(scene, 0, 0, 0, 4, 2.6);
      scene.add(bot.root);
      let yaw = 0;
      return (time: number, age: number, delta: number, position: number, compact: boolean, reduced: boolean) => {
        const slot = offset(i, position);
        const distance = Math.abs(slot);
        const active = canvas.dataset.player === id;
        const depth = Math.min(1, distance);
        const edge = Math.max(0, distance - 1);
        // Move beyond the clipping plane before wrapping to the other end.
        const exit = Math.max(0, distance - (compact ? 1 : 2));
        const x = camera.right * (slot * (compact ? .68 : .4) + Math.sign(slot) * exit * .46);
        const z = -2 * distance;
        const ground = (compact ? -2.55 : -2.83) + .38 * distance;
        const scale = 1 - .28 * depth - .13 * edge;
        const entering = reduced ? 1 : Math.min(1, time * 2.6 - distance * .16);
        const lift = active && !reduced ? Math.sin(Math.PI * Math.min(1, age * 2.1)) : 0;
        bot.root.visible = contact.visible = Math.abs(x) < camera.right * 1.16 && entering > 0;
        if (!bot.root.visible) return;

        settings.motion = active ? moves[Number(canvas.dataset.move)] : "Idle";
        settings.face = active && canvas.dataset.smile === "true" ? "Happy" : "Focused";
        pose(bot, settings, active ? age : time + i);
        const facing = active ? Number(canvas.dataset.yaw) : -.29 * slot;
        yaw += (facing - yaw) * (reduced ? 1 : 1 - Math.exp(-18 * delta));
        bot.root.rotation.y = yaw + (active ? .1 * Math.sin(time * 1.6) : 0);
        const size = scale * (1 - (1 - entering) ** 3);
        bot.root.scale.setScalar((compact ? 1.81 : 1.99) * size);
        bot.root.position.set(x, ground + lift * .27, z);
        contact.position.set(x, ground, z);
        contact.scale.setScalar(size);
        contact.material.opacity = .65 - .24 * lift;
      };
    });
    let position = Number(canvas.dataset.index);
    let start = 0;
    let last = "";
    return {
      frame(time, delta, reduced) {
        const index = Number(canvas.dataset.index);
        const cue = index + ":" + canvas.dataset.move;
        if (cue !== last) {
          last = cue;
          start = time;
        }
        const diff = offset(index, position);
        position += diff * (reduced || Math.abs(diff) < .001 ? 1 : 1 - Math.exp(-10 * delta));
        const compact = camera.right / camera.top < 2;
        for (const update of players) {
          update(reduced ? 1 : time, reduced ? 1 : time - start, delta, position, compact, reduced);
        }
      },
    };
  });
}
