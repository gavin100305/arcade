import { useRef } from "react";
import Link from "next/link";
import { ArrowRight, TvMinimal, X } from "lucide-react";
import { SignalArt } from "../tv/signal";

export function TVGuide() {
  const address=useRef<HTMLElement>(null);
  const dialog=useRef<HTMLDialogElement>(null);
  return <>
    <button type="button" className="tv-guide-open" aria-label="Play on TV" title="Play on TV"
      onClick={()=>{ if (address.current) address.current.textContent=location.host+"/tv"; dialog.current?.showModal(); }}><TvMinimal size={20}/></button>
    <dialog ref={dialog} className="tv-guide" aria-labelledby="tv-instructions">
      <button aria-label="Close TV instructions" onClick={()=>dialog.current?.close()}><X/></button>
      <SignalArt/>
      <h2 id="tv-instructions">Play on <span>TV.</span></h2>
      <p>Open this address in your TV browser</p>
      <strong ref={address}/>
      <p>Choose <b>Open TV room</b>, then scan the QR code with each phone. The first phone picks the game.</p>
      <Link href="/tv" prefetch={false} className="play">Use this screen <ArrowRight size={20}/></Link>
      <small>TV browser too old? Connect this laptop by HDMI.</small>
    </dialog>
  </>;
}
