import * as T from "three";
import { buildRobot } from "../characters/robot";
import { defaults, pose } from "../characters/pose";
import { marshal } from "./marshal";
import { mount, shadow } from "./stage";

// A short arc of road. The surface moves in the tracking camera's frame,
// with the two drivers trading the inside line.
export function create(canvas: HTMLCanvasElement) {
  return mount(canvas, (scene, camera) => {
    camera.position.set(-7,7,14);
    camera.lookAt(0,0,0);
    const referee = marshal(scene,camera);
    const track = new T.Group();
    scene.add(track);
    track.position.y = -1.45;
    const floor = document.createElement("canvas");
    floor.width=1024;
    floor.height=1024;
    const ctx = floor.getContext("2d")!;
    ctx.fillStyle = "#414051";
    ctx.fillRect(0,0,1024,1024);
    for (let y=0;y<1024;y+=64) {
      for (const x of [0,976]) {
        ctx.fillStyle = y%128 ? "#fc4743" : "#fff4d8";
        ctx.fillRect(x,y,48,64);
      }
      ctx.fillStyle = "#ffdc36";
      for (const x of [56,958]) ctx.fillRect(x,y,10,64);
      ctx.fillStyle = "#fff9e3";
      if (y%256===0) ctx.fillRect(506,y,12,126);
    }
    for(let i=0;i<22;i++) for(let j=0;j<3;j++) {
      ctx.fillStyle = (i+j)%2 ? "#fff7eb" : "#181522";
      ctx.fillRect(72+i*40,450+j*40,40,40);
    }
    const road = new T.CanvasTexture(floor);
    road.colorSpace = T.SRGBColorSpace;
    road.wrapT = T.RepeatWrapping;
    const surface = new T.Mesh(new T.PlaneGeometry(8.6,7.8),new T.MeshBasicMaterial({map:road}));
    surface.rotation.x=-Math.PI/2;
    track.add(surface);
    const plinth = new T.Mesh(new T.BoxGeometry(8.6,.24,7.8),new T.MeshStandardMaterial({color:0x26212c}));
    plinth.position.y=-.13;
    track.add(plinth);
    shadow(track,0,-.36,0,13,12,.35);
    function palm(x: number, z: number, size: number) {
      const tree = new T.Group();
      track.add(tree);
      tree.position.set(x,0,z);
      tree.scale.setScalar(size);
      const sand = new T.Mesh(new T.CylinderGeometry(.73,.84,.22,16),new T.MeshStandardMaterial({color:0xffc64e}));
      tree.add(sand);
      const water = new T.Mesh(new T.CylinderGeometry(.93,.88,.23,16),new T.MeshStandardMaterial({color:0x1aaea9}));
      water.position.y=-.18;
      tree.add(water);
      const trunk = new T.Mesh(new T.CylinderGeometry(.1,.19,2.6,9), new T.MeshStandardMaterial({color:0xb3582f}));
      trunk.position.y=1.3;
      tree.add(trunk);
      for (let i=0;i<8;i++) {
        const a = i*Math.PI/4;
        const leaf = new T.Mesh(new T.SphereGeometry(.72,6,5),new T.MeshStandardMaterial({color:i%2 ? 0x59ad39:0x12815a}));
        leaf.scale.set(.46,.16,1);
        leaf.position.set(.57*Math.sin(a),2.65+i%2*.18,.57*Math.cos(a));
        leaf.rotation.set(.43-i%2*.5,a,0,"YXZ");
        tree.add(leaf);
      }
      shadow(track,x,.02,z,1.4,1.2);
    }
    palm(-4,-2.9,1.24);
    palm(4,-2.8,1.02);
    const drivers = (["bolt","inferno"] as const).map((id,i) => {
      const robot = buildRobot(id);
      const settings = defaults(id);
      settings.motion = "Idle";
      settings.face = "Focused";
      robot.root.scale.setScalar(1.26);
      track.add(robot.root);
      const shade = shadow(track,0,.025,0,4.45,5.3,.86);
      const side = i ? 1 : -1;
      return (t: number) => {
        settings.steering=.26*Math.sin(2.8*t+side);
        pose(robot,settings,t);
        robot.root.position.set(side*(1.81+.14*Math.cos(2*t)),.02,side*Math.sin(1.6*t)*.89);
        robot.root.rotation.y = -.12 + settings.steering*.18;
        shade.position.set(robot.root.position.x,.025,robot.root.position.z);
        for (const {spin,radius} of robot.kart!.axles) spin.rotation.x=t*6/radius;
      };
    });
    return { frame(t) {
      referee(t,Number(canvas.dataset.arrival || 0));
      road.offset.y=-t*.77;
      track.rotation.y = .08*Math.sin(t*1.6);
      drivers.forEach(drive => drive(t));
    }};
  });
}
