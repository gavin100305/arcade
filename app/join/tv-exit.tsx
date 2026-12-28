import { useRef } from "react";
import { createPortal } from "react-dom";
import { TvMinimal } from "lucide-react";
import type { Command } from "./tv-select";

export function TVExit({race,send,busy,error}:{race:string;send:Command;busy:boolean;error:string}) {
  const dialog=useRef<HTMLDialogElement>(null);
  return createPortal(<>
    <button className="tv-quit" aria-label="TV menu" onClick={()=>dialog.current?.showModal()}><TvMinimal size={18}/></button>
    <dialog ref={dialog} className="tv-quit-panel">
      <h2>Return everyone to the TV lobby?</h2>
      <button disabled={busy} onClick={()=>dialog.current?.close()}>Keep playing</button>
      <button disabled={busy} onClick={()=>send("finish",{race})}>End match</button>
      {error && <p role="alert">{error}</p>}
    </dialog>
  </>,document.body);
}
