import { copyText } from "./clipboard";
import { useState } from "react";
import { Link2, Share2 } from "lucide-react";

export function Invitation({url,seconds,done,host,game}:{
  url:string; host:string; game:string; seconds:number; done:()=>void;
}) {
  const [manual,setManual] = useState(false);
  async function copy() {
    if (await copyText(url)) done();
    else setManual(true);
  }
  async function share() {
    try {
      await navigator.share({
        title: "You’re invited to an Arcade room",
        text: `${host} invited you to play ${game || "together"} on Arcade. Open this link on your laptop to join.`,
        url,
      });
    } catch (error) {
      if (!(error instanceof Error && error.name==="AbortError")) setManual(true);
    }
  }
  return <div className="room-invitation">
    <p>Send this link to a friend to open on their laptop. Expires in {Math.floor(seconds/60)}:{String(seconds%60).padStart(2,"0")}.</p>
    <div>
      {typeof navigator.share==="function" && <button onClick={share}><Share2 size={17}/>Share</button>}
      <button onClick={copy}><Link2 size={18}/>Copy link</button>
    </div>
    {manual && <label>Copy this invitation link
      <input readOnly onFocus={e=>e.currentTarget.select()} value={url} onClick={e=>e.currentTarget.select()}/>
    </label>}
  </div>;
}
