import Image from "next/image";
import { useEffect, useRef } from "react";
import type { Session } from "../lobby/session";

export function Ticket({invite,seconds,renew,busy}:{invite:Session["invite"];seconds:number;renew:()=>void;busy:boolean}) {
  const lastAttempt=useRef(0);
  useEffect(()=>{
    const now=Date.now();
    if (!busy && invite.expiresAt<=now && now-lastAttempt.current>10000) {
      lastAttempt.current=now;
      renew();
    }
  },[busy,invite.expiresAt,renew]);
  const {code}=invite;
  return <div className="tv-ticket">
    {seconds>0 ? <>
      <Image unoptimized priority width={480} height={480} alt="Scan to join this TV room" src={invite.qrCode}/>
      <div className="tv-code">{code.slice(0,4)} {code.slice(4)}</div>
      <div>{new URL(invite.joinUrl).host}/join</div>
    </> : <button className="tv-tool" disabled={busy} onClick={renew}>{busy?"Refreshing…":"Refresh code"}</button>}
  </div>;
}
