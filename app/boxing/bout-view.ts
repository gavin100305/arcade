import * as T from "three";
import {arena} from "./arena";
import {walkout,type Boxer} from "./walkout";
import {official} from "./official";
import {defaults,pose} from "../characters/pose";
import type {Match} from "./rules";

export function boutView(canvas:HTMLCanvasElement,ids:Boxer[]){
 const renderer=new T.WebGLRenderer({canvas,antialias:true});
 renderer.setPixelRatio(Math.min(1.5,devicePixelRatio));
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(40,1,.1,80);
 const stadium=arena(scene),show=walkout(scene,stadium,ids),ref=official(scene);
 show.update(28,0,camera);
 const settings=ids.map(id=>defaults(id));
 const resize=()=>{
 const {clientWidth:w,clientHeight:h}=canvas;
 renderer.setSize(w,h,false);camera.aspect=w/h;camera.fov=Math.max(40,Math.atan(.61/camera.aspect)*360/Math.PI);camera.updateProjectionMatrix()
 };
 const observer=new ResizeObserver(resize);observer.observe(canvas);resize();
 function render(m:Match,t:number){
 const count=m.phase==="count",intro=m.phase==="intro";
 camera.position.set(0,count?4.25:3.35,count?7.8:7.25);
 camera.lookAt(0,1.24,0);
 ref(m,t);
 show.corners.forEach(({bot,shadows,coach},i)=>{
 const fallen=count&&m.down===i;
 const fall=fallen?T.MathUtils.smoothstep(m.age,0,.55)*(m.players[i].downs===1?1-T.MathUtils.smoothstep(m.age,4.8,5.7):1):0;
 const distance=count?1.57:intro?1.88:1.34;
 const opts=settings[i];opts.motion="Idle";opts.face="Focused";
 pose(bot,opts,t);
 bot.root.position.set(-distance,0,0);
 bot.root.rotation.set(0,Math.PI*.45,0);
 bot.athlete.rotation.x-=fall*1.48;
 bot.athlete.position.y-=fall*.65;
 shadows[0].position.set(-distance,.012,0);
 coach.left.shoulder.rotation.z=2.1+.24*Math.sin(t*5);
 });
 stadium.update(t,camera);renderer.render(scene,camera)
 }
 return {render,dispose(){
 observer.disconnect();show.dispose();stadium.dispose();
 scene.traverse(n=>{if(n instanceof T.Mesh||n instanceof T.Sprite){n.geometry.dispose();n.material.map?.dispose();n.material.dispose();if(n instanceof T.InstancedMesh)n.dispose()}});
 renderer.dispose()
 }}
}
