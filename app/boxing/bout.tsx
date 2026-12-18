"use client";
import {createPortal} from "react-dom";
import {useCallback,useEffect,useRef,useState} from "react";
import {connect,type Network} from "./network";
import {Pad} from "./pad";
import {combat,latch,fixedClock,sparringPartner,type Action} from "./combat";
import {match,type Match} from "./rules";
import type {Boxer} from "./walkout";
import "./boxing.css";

function cue(m:Match){
 if(m.phase==="intro")return m.age<2?"Round "+m.round:"Box!";
 if(m.phase==="count")return "Count "+String(Math.min(10,Math.floor(m.age)+1));
 if(m.phase==="break")return m.winner===-1?"Draw":"Round over";
 return "";
}
export function Bout({ids:lineup,exit,network,rematch}:{ids:Boxer[];exit:()=>void;network?:Network;rematch?:()=>void}){
 const [ids]=useState(lineup),[initial]=useState(network),[waiting,wait]=useState(network?"Connecting":"");
 const link=useRef<ReturnType<typeof connect>|null>(null);
 const canControl=!initial||initial.players.some(p=>p.seat&&!p.paired&&(p.screen??1)===initial.screen);
 const host=!initial||initial.screen===1;
 useEffect(()=>{if(network)link.current?.sync(network.race)},[network]);
 const canvas=useRef<HTMLCanvasElement>(null);
 const [m,set]=useState(match),[serial,replay]=useState(0);
 const input=useRef(latch());
 const send=useCallback((a:Action|null)=>{if(link.current)link.current.press(a);else input.current.press(a)},[]);
 const [error,fail]=useState(false);
 useEffect(()=>{
 let disposed=false,frame=0,dispose:(()=>void)|undefined;
 import("./bout-view").then(({boutView})=>{
 if(disposed)return;
 const view=boutView(canvas.current!,ids);dispose=view.dispose;
 const state=match(),step=fixedClock();const session=link.current=initial?connect(initial,state):null;let last=performance.now(),clock=0;
 function tick(now:number){
 const dt=Math.max(0,Math.min(.25,(now-last)/1000));last=now;clock+=dt;
 const blocked=session?.tick()??"";
 wait(blocked);
 if(!blocked&&!session?.remote)step(dt,dt=>combat(state,session?session.inputs():[input.current.read(),sparringPartner(state)],dt));
 view.render(state,clock);set(structuredClone(state));frame=requestAnimationFrame(tick)
 }
 frame=requestAnimationFrame(tick)
 }).catch(()=>fail(true));
 return ()=>{disposed=true;link.current?.dispose();link.current=null;cancelAnimationFrame(frame);dispose?.()}
 },[ids,serial,initial]);
 return createPortal(<main className="fight-night bout"><canvas ref={canvas}/>
 <header>{ids.map((id,i)=><div key={i}><strong>{initial?.players[i].name??(id==="boxing"?"Boxer":id)}</strong><b>{m.points[i]}</b><label>HP <meter max={100} value={m.players[i].hp}/></label><label>STA <progress max="100" aria-label="Stamina" value={m.players[i].energy}/></label></div>)}
 <time>R{m.round} · {Math.ceil(m.seconds)}</time></header>
 {waiting&&!error?<output>{waiting}</output>:cue(m)&&<output key={cue(m)}>{cue(m)}</output>}
 {waiting&&!error?null:error?<output>WebGL unavailable</output>:m.phase==="winner"?<output>{initial?.players[m.winner].name??ids[m.winner]} wins {host&&<button onClick={rematch??(()=>replay(n=>n+1))}>Rematch</button>}</output>:m.phase==="fight"&&canControl?<Pad send={send}/>:null}
 {host&&<button className="quit-bout" onClick={exit}>Exit</button>}</main>,document.body)
}
