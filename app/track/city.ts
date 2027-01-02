import * as T from "three";
import { frame, length, weather } from "./circuit";
import { basis, type Kit, V } from "./kit";
import { blocks } from "./city-blocks";
import { halos } from "./city-light";

export function city(world: Kit) {
  const {scene, put, beam} = world;
  const night = weather === "night";
  put("box",0x404859,new V(0,-1,0),2400,2,2400);
  blocks(world);
  const bulbs: T.Vector3[] = [];
  for(let d=0;d<length;d+=32) {
    const f=frame(d), q=basis(f);
    for(const s of [-1,1]) {
      const x=11.45*s;
      const base=f.at(x,.21);
      put("pole",0x273447,f.at(x,4.6),.18,9,.18);
      put("pole",0x192434,f.at(x,.76),.41,1.1,.41);
      beam(f.at(x,8.9),f.at(s*8,9.45),.15,0x435066);
      put("soft",0x303644,f.at(s*8,9.45),1.85,.26,.68,q);
      bulbs.push(f.at(s*8,9.27));
      if (d%96===0) put("box",0x394052,base.addScaledVector(f.forward,2),.78,1.7,.65,q);
    }
  }
  const lights=new T.InstancedMesh(new T.BoxGeometry(1.65,.11,.54),
    new T.MeshBasicMaterial({color:night?0xffedc4:0xbcc5cc}),bulbs.length);
  bulbs.forEach((p,i)=>lights.setMatrixAt(i,new T.Matrix4().makeTranslation(p)));
  scene.add(lights);
  if(night) halos(scene,bulbs,0xffcf8d,9);
  const wash = new T.PointLight(0xffd39c, 0, 23, 2);
  if (night) scene.add(wash);
  return (_time:number,camera:T.Camera) => {
    if (!night) return;
    let nearest=Infinity;
    for (let i=0;i<bulbs.length;i+=2) {
      const distance=bulbs[i].distanceToSquared(camera.position);
      if(distance<nearest) {
        nearest=distance;
        wash.position.lerpVectors(bulbs[i],bulbs[i+1],.5);
      }
    }
    wash.intensity=135*(1-T.MathUtils.smoothstep(nearest,120,340));
  };
}
