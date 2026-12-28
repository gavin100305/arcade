import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import type { Session } from "../lobby/session";

export function Ticket({invite,seconds,renew,busy}:{invite:Session["invite"];seconds:number;renew:()=>void;busy:boolean}) {
  const [retry,attempt]=useState(0);
  const lastAttempt=useRef(0);
  useEffect(()=>{
    const now=Date.now();
    if (busy || invite.expiresAt>now) return;
    if (now-lastAttempt.current>=15000) {
      lastAttempt.current=now;
      renew();
    } else {
      const timer = window.setTimeout(()=>attempt(n=>n+1),15000-(now-lastAttempt.current));
      return ()=>clearTimeout(timer);
    }
  },[busy,invite.expiresAt,renew,retry]);
  const {code}=invite;
  return <div className="tv-ticket">
    {seconds>0 ? <>
      <Image unoptimized priority width={480} height={480} alt="Scan to join this TV room" src={invite.qrCode}/>
      <div className="tv-code">{code.slice(0,4)} {code.slice(4)}</div>
      <div>{new URL(invite.joinUrl).host}/join</div>
      <small>New code in {Math.floor(seconds/60)}:{String(seconds%60).padStart(2,"0")}</small>
    </> : <button className="tv-tool" disabled={busy} onClick={renew}>{busy?"Refreshing…":"Refresh code"}</button>}
  </div>;
}
