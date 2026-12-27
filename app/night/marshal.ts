import * as T from "three";
import { buildRobot } from "../characters/robot";
import { defaults, grip, pose } from "../characters/pose";

// The travelling mark lands at the visor. Keep the guide aligned to the
// camera while the cars and track bank beneath it.
export function marshal(scene: T.Scene, camera: T.Camera) {
  const bot = buildRobot("wave");
  const suit = defaults("wave");
  suit.motion = "Idle";
  suit.face = "Happy";
  const rig = new T.Group();
  rig.quaternion.copy(camera.quaternion);
  scene.add(rig);
  rig.add(bot.root);
  const staff = new T.Group();
  bot.body.add(staff);
  const pole = new T.Mesh(new T.CylinderGeometry(.042,.042,1.54,10),new T.MeshStandardMaterial({color:0x393741}));
  pole.position.y=.48;
  staff.add(pole);
  const tip = new T.Mesh(new T.SphereGeometry(.08),new T.MeshStandardMaterial({color:0xffb91a}));
  tip.position.y=1.26;
  staff.add(tip);
  const fabric = new T.PlaneGeometry(1.38,.91,24,4);
  fabric.translate(-.69,.72,0);
  const faces = fabric.index!;
  for (let i=0;i<faces.count;i+=24) {
    const tile = i/24;
    fabric.addGroup(i,24,(tile+Math.floor(tile/6))%2);
  }
  const flag = new T.Mesh(fabric,[0x1c1722,0xfff6e7].map(color =>
    new T.MeshBasicMaterial({color,side:T.DoubleSide})));
  staff.add(flag);
  const vertex = fabric.attributes.position;
  const prop = new T.Group();
  bot.head.add(prop);
  prop.position.y=.49;
  const blade = new T.Mesh(new T.SphereGeometry(.16,16,8),new T.MeshStandardMaterial({color:0xff4932}));
  blade.scale.set(3.2,.23,.62);
  const stem = new T.Mesh(new T.CylinderGeometry(.033,.033,.23,8),pole.material);
  stem.position.y=-.09;
  prop.add(blade,stem);
  const target = new T.Vector3();
  return (t: number, arrival: number) => {
    rig.visible = arrival > 0;
    if (!rig.visible) return;
    pose(bot,suit,t);
    bot.athlete.position.set(0,-1.32,0);
    bot.root.position.set(-.35,2.64+.1*Math.sin(t*3.3),2);
    bot.root.scale.setScalar(.97*arrival);
    bot.head.rotation.x = .16;
    bot.head.rotation.y = .21*Math.sin(2.1*t);
    prop.rotation.y=t*27;
    bot.left.shoulder.rotation.z = .88+.34*Math.cos(t*3.8);
    bot.left.elbow.rotation.x=-1.1;
    staff.position.set(-1.03,.44+.23*Math.sin(t*4.5),.24);
    staff.rotation.z = .37+.41*Math.sin(t*4.5);
    grip(bot.right,target.copy(staff.position),new T.Vector3(-1,-1,0));
    for (const leg of [bot.left,bot.right]) {
      leg.upper.rotation.set(-.48+leg.side*.31*Math.sin(t*4),0,.2*leg.side);
      leg.lower.rotation.x = 1.1;
    }
    for(let i=0;i<vertex.count;i++) {
      const x = vertex.getX(i);
      vertex.setZ(i,x*.19*Math.sin(x*6+t*9));
    }
    vertex.needsUpdate=true;
  };
}
