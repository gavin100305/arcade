import { TvMinimal, Maximize, Minimize } from "lucide-react";
import { useState, useEffect, type ReactNode } from "react";

export function Frame({children,actions}:{children:ReactNode;actions?:ReactNode}) {
  const [full,setFull]=useState(()=>!!document.fullscreenElement);
  const [supported,setSupported]=useState(()=>!!document.fullscreenEnabled);
  useEffect(()=>{
    const update=()=>setFull(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange",update);
    return ()=>document.removeEventListener("fullscreenchange",update);
  },[]);
  async function toggle() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch { setSupported(false); }
  }
  return <div className="tv-shell">
    <div className="tv-bar">
      <div className="wordmark"><span className="bot-mark"><i/></span>Arcade <b><TvMinimal/>TV</b></div>
      {supported && <button className="tv-tool" onClick={toggle}>{full?<Minimize/>:<Maximize/>}{full?"Exit fullscreen":"Fullscreen"}</button>}
      {actions}
    </div>
    {children}
  </div>;
}
