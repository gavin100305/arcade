"use client";

import { useCallback, useEffect, useState } from "react";
import { api, remember, restore, type Session } from "../lobby/session";
import { Room } from "../lobby/console";
import { Playfield } from "../playfield";
import { checkTV, type Checks } from "./probe";
import { useRemote } from "./remote";
import { Welcome } from "./welcome";
import "./tv.css";

export default function Display() {
  const [checks,setChecks]=useState<Checks>();
  const [session,enter]=useState<Session>();
  const [busy,setBusy]=useState(false);
  const [notice,notify]=useState("");
  useRemote();
  useEffect(()=>{
    document.documentElement.setAttribute("data-arcade-tv","");
    const frame=requestAnimationFrame(()=>{
      const info=checkTV();
      setChecks(info);
      if (info.ok) enter(restore(false,true));
    });
    return ()=>{
      cancelAnimationFrame(frame);
      document.documentElement.removeAttribute("data-arcade-tv");
    };
  },[]);
  const exit=useCallback((message="")=>{
    remember(undefined,false,true);
    enter(undefined);
    notify(message==="Room ended"?"":message);
  },[]);
  async function open() {
    if (busy) return;
    setBusy(true);
    notify("");
    try {
      const response=await fetch(api,{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({tv:true}),signal:AbortSignal.timeout(12000)});
      if (!response.ok) throw Error();
      const next:Session=await response.json();
      if (!next.room.tv) throw Error();
      remember(next);
      enter(next);
    } catch {
      notify("Couldn’t open a room. Check your connection and try again.");
    } finally { setBusy(false); }
  }
  if (!checks) return <main style={{padding:"10vh 7vw",background:"#191715",color:"white",minHeight:"100vh",fontSize:"2vw"}}>
    <h1 style={{fontSize:"5vw",fontWeight:750,color:"#ffe04b"}}>Arcade TV</h1>
    <p>Checking this screen…</p>
    <p style={{marginTop:"2em"}}>If this message stays here, update your TV browser or connect a laptop by HDMI and open this page on the laptop.</p>
  </main>;
  return <div className="landing tv-page">
    <Playfield/>
    <main>{session ? <Room initial={session} exit={exit}/> : <Welcome checks={checks} open={open} busy={busy} message={notice}/>}</main>
  </div>;
}
