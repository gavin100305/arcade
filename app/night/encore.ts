import { buildRobot } from "../characters/robot";
import { defaults, pose } from "../characters/pose";
import { mount, shadow } from "./stage";

export function create(canvas: HTMLCanvasElement) {
  return mount(canvas, (scene, camera) => {
    camera.position.set(0, 2, 15);
    camera.lookAt(0,0,0);
    const friends = (["tank","wave","orbit"] as const).map((id,i) => {
      const bot = buildRobot(id);
      const settings = defaults(id);
      settings.gear = "none";
      settings.motion = i === 1 ? "Wave" : "Idle";
      settings.face = "Happy";
      bot.root.scale.setScalar(i === 1 ? 2.06 : 1.68);
      scene.add(bot.root);
      const x = (i-1)*5.25;
      const z = i === 1 ? -1 : 1;
      shadow(scene,x,-1.85,z,4.6,3);
      return (time: number, look: number, jump: number) => {
        pose(bot, settings, time+i);
        const side = 1-i;
        bot.root.rotation.y = .4*side;
        bot.root.position.set(x,-1.85+jump,z);
        bot.head.rotation.y += look*.45;
        bot.head.rotation.x = .18 - jump*.28;
        bot.body.rotation.z = -.09*side + look*.09;
        if (side !== 0) {
          for (const limb of [bot.left,bot.right]) {
            limb.shoulder.rotation.z = limb.side * (.28 + jump * 1.6);
            limb.elbow.rotation.x = -.76;
          }
        }
      };
    });
    let look = 0, jumpTime = 1;
    return { frame(t,dt,reduced) {
      look += (Number(canvas.dataset.look) - look) * Math.min(1,dt*8);
      if (canvas.dataset.go) jumpTime = 0;
      delete canvas.dataset.go;
      jumpTime += dt;
      friends.forEach((play,i) => play(reduced?0:t, reduced?0:look, reduced?0:Math.max(0, Math.sin(Math.min(1,jumpTime*2.45-i*.09)*Math.PI))));
    }};
  });
}
