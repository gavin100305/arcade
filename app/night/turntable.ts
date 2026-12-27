import * as T from "three";
import { buildRobot, type Sport } from "../characters/robot";
import { defaults, pose, type Motion } from "../characters/pose";
import { mount, shadow } from "./stage";

export function create(canvas: HTMLCanvasElement) {
  return mount(canvas, (scene, camera) => {
    camera.position.set(0, 4, 16);
    camera.lookAt(0, 0, 0);
    const podium = new T.Group();
    podium.position.y = -2.83;
    scene.add(podium);
    shadow(podium,0,-.55,0,9.4,7.3,.32);
    for (const [radius,height,y,color] of [[3.09,.28,-.34,0x251b19],[3.12,.13,-.19,0xffae15],[3.07,.22,-.08,0x302326],[2.95,.14,.02,0xffcf33],[2.63,.15,.025,0xffe468]]) {
      const disk = new T.Mesh(new T.CylinderGeometry(radius,radius,height,80),new T.MeshStandardMaterial({color,roughness:.44}));
      disk.position.y=y;
      podium.add(disk);
    }
    const contact = shadow(podium,0,.108,0,3.85,2.36,.68);
    let bot: ReturnType<typeof buildRobot>;
    let settings: ReturnType<typeof defaults>;
    let start = 0, lastMove = "", yaw = 0;
    return {
      frame(time,delta,reduced) {
        const id = canvas.dataset.player as Sport;
        if (bot?.player !== id) {
          if (bot) {
            scene.remove(bot.root);
            bot.dispose();
          }
          bot = buildRobot(id);
          settings = defaults(id);
          scene.add(bot.root);
          start = time;
          yaw = 0;
        }
        if (lastMove !== canvas.dataset.move) {
          lastMove = canvas.dataset.move!;
          start = time;
        }
        settings.motion = lastMove as Motion;
        settings.face = canvas.dataset.smile === "true" ? "Happy" : "Focused";
        const age = reduced ? 1 : time - start;
        const t = Math.min(1,age*2.4);
        const lift = Math.sin(Math.PI*t);
        pose(bot,settings,age);
        const angle = Number(canvas.dataset.yaw);
        yaw += (angle-yaw)*(reduced ? 1 : 1-Math.exp(-18*delta));
        bot.root.rotation.y = yaw+.21+(reduced?0:Math.sin(time*1.22)*.17)-lift*.3;
        bot.root.scale.setScalar(1.88+lift*.09);
        bot.root.position.y = -2.72+lift*.36;
        contact.material.opacity = .68-.38*lift;
      },
    };
  });
}
