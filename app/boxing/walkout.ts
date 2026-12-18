import * as T from "three";
import { buildRobot, roster, type Robot } from "../characters/robot";
import { defaults, pose } from "../characters/pose";
import { type Fighter, isFighter } from "../characters/boxing";
import { paint } from "../track/kit";
import { box, blue, red, ink, label } from "./ring";
import type { arena } from "./arena";

export type Boxer=Fighter|"boxing";
export const duration=12;
export function matchup(id:string|null):[Boxer,Boxer]{
 const first=id && (isFighter(id)||id==="boxing")?id:"king";
 return [first,first==="bandit"?"lucky":"bandit"];
}
const ramp=(t:number,a:number,b:number)=>T.MathUtils.clamp((t-a)/(b-a),0,1);
const ease=(t:number,a:number,b:number)=>T.MathUtils.smoothstep(t,a,b);

function trainer(color:number){
 const bot=buildRobot("wave");
 bot.accent.color.setHex(color);
 bot.root.scale.setScalar(.88);
 bot.setNumber("C");
 box(bot.head,.87,.19,.71,0,.26,0,ink,.08);
 box(bot.head,.82,.05,.38,0,.2,.35,color,.025);
 for(const x of [-.29,.29]){
 box(bot.body,.15,.62,.15,x,.12,.28,0xfff7e1,.05);
 box(bot.body,.15,.045,.155,x,-.1,.28,color);
 }
 return bot;
}

// Articulate the hips, knees and ankles against the distance travelled.
function stride(bot:Robot,distance:number,weight:number,raise:number){
 const angle=distance*Math.PI/.76;
 bot.athlete.rotation.set(0,.1*Math.sin(angle)*weight,0);
 bot.athlete.position.y=1.114-.07*Math.sin(angle)**2*weight;
 bot.body.rotation.y=-.21*Math.sin(angle)*weight;
 for(const limb of [bot.left,bot.right]){
 const swing=limb.side*Math.sin(angle)*weight;
 const knee=.78*Math.max(0,limb.side*Math.cos(angle))*weight;
 limb.upper.rotation.set(-.43*swing-knee*.52,0,.09*limb.side);
 limb.lower.rotation.x=knee;
 limb.foot.rotation.x=-limb.upper.rotation.x-knee;
 limb.shoulder.rotation.set(-.23+.34*swing,0,limb.side*(.31+raise*1.96));
 limb.elbow.rotation.set(-.54+raise*.3,0,limb.side*raise*.31);
 }
}
function title(id:Boxer,color:string){
 return paint(1024,512,c=>{
 c.fillStyle=color;c.fillRect(0,0,1024,512);c.fillStyle="#101127";c.fillRect(0,54,1024,404);
 label(c,"★   "+roster[id].number+"   ★",512,151,75,"#ffcd36");
 label(c,roster[id].name.toUpperCase(),512,316,190);
 })
}

// Open the centre of the ropes only. The ties and posts stay fixed.
function gate(ropes:T.Mesh[]){
 return ropes.map((rope,i)=>{
 rope.geometry.dispose();
 const geo=rope.geometry=new T.CylinderGeometry(.045,.045,7.88,12,36);
 const pos=geo.attributes.position,base=pos.clone();
 const offset=[-.37,-.72,-1.05,1.02][i];
 let prev=-1;
 return (open:number)=>{
 if(prev===open)return;
 prev=open;
 for(let j=0;j<pos.count;j++){
 const bend=1-ease(Math.abs(base.getY(j)),.86,2.15);
 pos.setX(j,base.getX(j)+bend*open*offset)
 }
 pos.needsUpdate=true;
 }
 })
}
export function walkout(scene:T.Scene,stadium:ReturnType<typeof arena>,ids:Boxer[]){
 const shadow=paint(128,128,c=>{
 const g=c.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,"#000b");g.addColorStop(1,"#0000");c.fillStyle=g;c.fillRect(0,0,128,128)
 });
 const mist=paint(128,128,c=>{
 const g=c.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,"#fff9");g.addColorStop(1,"#fff0");c.fillStyle=g;c.fillRect(0,0,128,128)
 });
 const corners=ids.map((id,index)=>{
 const s=index===0?-1:1,color=index===0?red:blue;
 const team=new T.Group();team.rotation.y=index*Math.PI;scene.add(team);
 const bot=buildRobot(id),coach=trainer(color);
 const settings=defaults(id),assistant=defaults("wave");
 assistant.motion="Idle";assistant.face="Happy";settings.face="Focused";
 const shadows=[bot,coach].map(actor=>{
 const mesh=new T.Mesh(new T.PlaneGeometry(2.6,1.35),new T.MeshBasicMaterial({map:shadow,transparent:true,depthWrite:false}));
 mesh.rotation.x=-Math.PI/2;team.add(actor.root,mesh);return mesh
 });
 const screen=title(id,index?"#3876ff":"#ed284a");
 const lights=new T.PointLight(0xffedde,38,8,1.8);
 const rim=new T.PointLight(color,62,7,1.8);rim.position.set(0,1,-17.5);
 team.add(lights,rim);
 const smoke=Array.from({length:26},()=>{
 const puff=new T.Sprite(new T.SpriteMaterial({map:mist,color,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));team.add(puff);return puff
 });
 const ropes=gate(stadium.ropes[index?0:2]);
 function frame(t:number,clock:number){
 team.visible=t>=0;
 const opening=ease(t,7.45,8.25)-ease(t,9.1,9.83);
 ropes.forEach(set=>set(opening));
 if(!team.visible)return;
 const walk=ramp(t,.45,6.4),steps=ramp(t,6.4,8),enter=ease(t,8,9.95);
 const z=-18+11.5*walk+2.08*steps+2.43*enter;
 const climb=Array.from({length:4},(_,i)=>ease(steps*4,i+.02,i+.88)).reduce((a,b)=>a+b,0);
 const y=-1.115+climb*.28;
 const moving=ease(t,.4,.81)-ease(t,9.39,9.94);
 const salute=ease(t,1,1.7)-ease(t,3.4,4);
 const poseTime=t-9.95;
 settings.motion=poseTime>=0&&poseTime<1.91?"Action":"Idle";
 pose(bot,settings,poseTime>=0&&poseTime<1.91?poseTime:clock);
 if(poseTime<0){
 stride(bot,z+18,moving,salute);
 bot.head.rotation.y=.42*Math.sin(t*2)*moving;
 bot.body.rotation.x+=opening*.23;
 }
 bot.root.position.set(-1.56*enter,y,z);
 bot.root.rotation.y=.62*enter;
 const progress=ramp(t,.65,7.95);
 pose(coach,assistant,clock);
 stride(coach,progress*13,1-ease(t,7.5,8),0);
 coach.root.position.set(1.25+.54*progress,-1.115,-19+13.51*progress);
 coach.root.rotation.y=-.43-progress*.47;
 if(t>8){coach.left.shoulder.rotation.z=2.13+.28*Math.sin(clock*6);coach.left.elbow.rotation.z=.6}
 for(const [i,actor] of [bot,coach].entries())shadows[i].position.copy(actor.root.position).y+=.012;
 lights.position.set(-1,2.6,z+2.35);lights.intensity=40*(1-ease(t,7,10));
 smoke.forEach((p,i)=>{
 const f=(i*.318+clock*.38)%1;
 p.position.set((i%2?1:-1)*(2-f*1.25),-1.2+f*2.65,-16.9+Math.sin(i)*.7);
 p.scale.setScalar(1.5+f*2);p.material.opacity=(1-f)*.56;
 });
 }
 return {s,screen,frame}
 });
 function update(t:number,clock:number,camera:T.PerspectiveCamera){
 corners.forEach((corner,i)=>corner.frame(t-duration*i,clock));
 const active=corners[Math.floor(t/duration)];
 for(const screen of stadium.screens)screen.material.map=active?.screen??stadium.board;
 if(!active)return;
 const u=t%duration,s=active.s;
 const z=18-11.5*ramp(u,.45,6.4);
 if(u<5.7){
 camera.position.set(-s*(1.15-2.15*ease(u,0,5.7)),1.06-.66*ease(u,0,4),s*(z-5.05));
 camera.lookAt(-s*.21,.09,s*z);
 }else if(u<9.55){
 camera.position.set(-s*5.45,2.5,s*2.25);
 camera.lookAt(0,.55+ease(u,6,8),s*(7.5-4.9*ramp(u,5.7,9.55)));
 }else{
 camera.position.set(s*.12,1.64,-s*(3.7-.8*ease(u,9.55,12)));
 camera.lookAt(s*1.55,1.32,s*2);
 }
 }
 return {update,dispose(){for(const corner of corners)corner.screen.dispose();stadium.board.dispose()}}
}
