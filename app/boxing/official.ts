import * as T from "three";
import {buildRobot} from "../characters/robot";
import {pose,defaults} from "../characters/pose";
import {box,ink} from "./ring";
import type {Match} from "./rules";

export function official(scene:T.Scene){
 const ref=buildRobot("wave"),settings=defaults("wave");
 settings.motion="Idle";ref.root.scale.setScalar(.82);
 ref.accent.color.setHex(0xf6f4ea);ref.setNumber("R");
 for(let i=-3;i<=3;i++)box(ref.body,.063,.51,.05,i*.119,.03,.312,ink,.015);
 box(ref.body,.22,.09,.09,0,.31,.33,0xe83142,.03);
 const shadow=new T.Mesh(new T.CircleGeometry(.57,32),new T.MeshBasicMaterial({color:ink,transparent:true,opacity:.34}));
 shadow.rotation.x=-Math.PI/2;shadow.scale.y=.52;
 scene.add(ref.root,shadow);
 return (m:Match,t:number)=>{
 const {age,phase}=m,count=phase==="count",start=phase==="intro";
 const retreat=start?T.MathUtils.smoothstep(age,1.4,3):1;
 pose(ref,settings,t);
 ref.root.position.set(count?(m.down?1:-1)*.15:-2.44*retreat,0,count?-1.04:-.55-1.55*retreat);
 shadow.position.copy(ref.root.position).y=.01;
 ref.root.rotation.y=count?(m.down?1:-1)*.48:.65*retreat;
 for(const limb of [ref.left,ref.right]){
 const raise=count&&limb.side===(m.down?1:-1)?2.06+.39*Math.cos(age*Math.PI*2):0;
 limb.shoulder.rotation.set(-.17,0,limb.side*(.24+raise+(start?1.59*(1-retreat):phase==="break"?1.25:0)));
 limb.elbow.rotation.x=-.4;
 }
 ref.head.rotation.x=count?.42:0;
 if(start){ref.left.upper.rotation.x=.32*Math.sin(age*10)*Math.sin(retreat*Math.PI);ref.right.upper.rotation.x=-ref.left.upper.rotation.x}
 }
}
