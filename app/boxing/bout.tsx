"use client";
import {useCallback,useEffect,useRef,useState} from "react";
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
export function Bout({ids,exit}:{ids:Boxer[];exit:()=>void}){
 const canvas=useRef<HTMLCanvasElement>(null);
 const [m,set]=useState(match),[serial,replay]=useState(0);
 const input=useRef(latch());
 const send=useCallback((a:Action|null)=>{input.current.press(a)},[]);
 const [error,fail]=useState(false);
 useEffect(()=>{
 let disposed=false,frame=0,dispose:(()=>void)|undefined;
 import("./bout-view").then(({boutView})=>{
 if(disposed)return;
 const view=boutView(canvas.current!,ids);dispose=view.dispose;
 const state=match(),step=fixedClock();let last=performance.now(),clock=0;
 function tick(now:number){
 const dt=Math.max(0,Math.min(.25,(now-last)/1000));last=now;clock+=dt;
 step(dt=>combat(state,[input.current.read(),sparringPartner(state)],dt));
 view.render(state,clock);set(structuredClone(state));frame=requestAnimationFrame(tick)
 }
 frame=requestAnimationFrame(tick)
 }).catch(()=>fail(true));
 return ()=>{disposed=true;cancelAnimationFrame(frame);dispose?.()}
 },[ids,serial]);
 return <main className="fight-night bout"><canvas ref={canvas}/>
 <header>{ids.map((id,i)=><div key={i}><strong>{id==="boxing"?"Boxer":id}</strong><b>{m.points[i]}</b><label>HP <meter max={100} value={m.players[i].hp}/></label><label>STA <progress max="100" aria-label="Stamina" value={m.players[i].energy}/></label></div>)}
 <time>R{m.round} · {Math.ceil(m.seconds)}</time></header>
 {cue(m)&&<output key={cue(m)}>{cue(m)}</output>}
 {error?<output>WebGL unavailable</output>:m.phase==="winner"?<output>{ids[m.winner]} wins <button onClick={()=>replay(n=>n+1)}>Rematch</button></output>:m.phase==="fight"?<Pad send={send}/>:null}
 <button className="quit-bout" onClick={exit}>Exit</button></main>
}
