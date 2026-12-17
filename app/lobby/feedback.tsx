import { useEffect, useRef, useState, type ReactNode } from "react";
import { Check, ChevronLeft, ChevronRight, X } from "lucide-react";
import { avatars, avatarName, nickname, validName } from "../profile/guest";
import { Portrait } from "../profile/profile";
import type { Host } from "@/lib/pairing/lobby";
import "./feedback.css";

export function Modal({title,close,children,busy}:{
  title:string; close:()=>void; children:ReactNode; busy:boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  },[]);
  return <dialog ref={ref} className="room-modal" aria-labelledby="modal-title"
    onCancel={e => { e.preventDefault(); if (!busy) close(); }}>
    <button className="dismiss" aria-label="Close" disabled={busy} onClick={close}><X size={18}/></button>
    <h2 id="modal-title">{title}</h2>
    {children}
  </dialog>;
}

export function NewPlayer({add,busy}:{add:(profile:Host)=>void;busy:boolean}) {
  const [name,setName] = useState(nickname);
  const [index,setIndex] = useState(0);
  const avatar = avatars[index];
  const cycle = (by:number) => setIndex((index+by+avatars.length)%avatars.length);
  return <form onSubmit={event => {
    event.preventDefault();
    if (validName(name) && !busy) add({name:name.trim(),avatar,expression:"Calm"});
  }}>
    <div className="guest-cycle">
      <button type="button" aria-label="Previous avatar" onClick={()=>cycle(-1)}><ChevronLeft/></button>
      <div><Portrait id={avatar}/>{avatarName(avatar)}</div>
      <button type="button" aria-label="Next avatar" onClick={()=>cycle(1)}><ChevronRight/></button>
    </div>
    <label>Player name<input value={name} maxLength={24} onFocus={e=>e.target.select()} onChange={e=>setName(e.target.value)}/></label>
    <button className="play" disabled={busy || !validName(name)}>Add player</button>
  </form>;
}

export function Toast({message}:{message:string}) {
  const [visible,setVisible] = useState(true);
  useEffect(()=>{
    const timer = setTimeout(()=>setVisible(false),2800);
    return ()=>clearTimeout(timer);
  },[]);
  const copied = message.endsWith(" copied");
  return visible && <div className={copied ? "room-toast copy-success" : "room-toast"} role="status">
    {copied && <svg aria-hidden="true" width="32" height="28" viewBox="0 0 32 28">
      <rect y="1" width="32" height="26" rx="9" fill="var(--lemon)"/>
      <rect x="3" y="6" width="26" height="16" rx="5" fill="#181515"/>
      <path d="M11 11v6m10-6v6" stroke="white" strokeWidth="3" strokeLinecap="round"/>
    </svg>}
    {message}
    <Check size={17} strokeWidth={3}/>
  </div>;
}
