import { buildRobot } from "../characters/robot";
import { defaults, pose } from "../characters/pose";
import { mount, shadow } from "../night/stage";

// Both hosts share one low-resolution transparent canvas. The invitation
// stays in the DOM at native resolution and never moves with the actors.
export function create(canvas:HTMLCanvasElement) {
  return mount(canvas,(scene,camera)=>{
    camera.position.set(0,1.8,16);
    camera.lookAt(0,0,0);
    const actors=(["wave","ember"] as const).map((id,i)=>{
      const bot=buildRobot(id);
      const settings=defaults(id);
      settings.face="Happy";
      settings.gear="none";
      settings.motion=i===0?"Wave":"Idle";
      bot.root.scale.setScalar(2.02);
      const side=i?1:-1;
      const x=side*6.3;
      scene.add(bot.root);
      shadow(scene,x,-3.15,0,4.8,4,.7);
      return (t:number)=>{
        const beat=(Math.cos(t*1.35+i)+1)*.5;
        pose(bot,settings,t);
        bot.root.rotation.y=-side*.34;
        bot.root.position.set(x,-3.13,0);
        bot.body.rotation.z=side*(.1+beat*.09);
        bot.head.rotation.y=side*(.2-.5*beat);
        bot.head.rotation.x=.09+beat*.1;
        const arm=i?bot.right:bot.left;
        arm.shoulder.rotation.set(-.35,0,-side*(1.22+beat*.26));
        arm.elbow.rotation.set(-.28,0,-side*(.32+beat*.24));
        if(i) {
          bot.left.shoulder.rotation.set(-.35,0,.69);
          bot.left.elbow.rotation.set(-1.2,0,-.45);
        }
      };
    });
    return { frame(t,dt,reduced) { actors.forEach(play=>play(reduced?0:t)); } };
  });
}
