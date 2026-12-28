import { useState } from "react";
import { Check, ChevronLeft, Play, Tv, UserMinus, X } from "lucide-react";
import type { Lobby, Seat } from "@/lib/pairing/lobby";
import { teams, avatarName, type Avatar } from "../profile/guest";
import { Portrait } from "../profile/profile";
import { ChannelSelect, type Command } from "./tv-select";
import { Options } from "./tv-options";
import "./tv-panel.css";

type Props = {room:Lobby;me:Seat;send:Command;pick:(bot:Avatar,ready:boolean)=>void;
  close:()=>void;busy:boolean;error:string};
export function TVPanel({room,me,send,pick,close,busy,error}:Props) {
  const [removing,remove]=useState("");
  const guest=room.players.find(p=>p.id===removing);
  const guests=room.players.filter(p=>p.id!==me.id);
  const waiting=guests.filter(p=>!p.ready);
  return <div className="tv-panel" role="region" aria-label="TV host">
    <div className="tv-panel-bar">
      <b><Tv size={22}/> TV host</b>
      <button onClick={close}><ChevronLeft size={18}/>Player lobby</button>
    </div>
    <fieldset disabled={busy}>
      <ChannelSelect room={room} send={send}/>
      <div className="tv-picks">
        {room.game ? <>
          <Options room={room} send={send}/>
          <div className="seat-bots">
            {teams[room.game].map(bot=><button key={bot} aria-label={avatarName(bot)}
              disabled={guests.some(p=>p.bot===bot)} aria-pressed={bot===me.bot}
              onClick={()=>pick(bot,false)}><Portrait id={bot}/></button>)}
          </div>
        </> : <h3>Pick a game for the big screen.</h3>}
        {guest ? <div className="tv-guest-list">
          <button onClick={()=>remove("")}><X size={16}/>Cancel</button>
          <button onClick={()=>{send("remove",{remove:guest.id});remove("");}}>Remove {guest.name}?</button>
        </div> : guests.length>0 && <div className="tv-guest-list">
          {guests.map(p=><button key={p.id} onClick={()=>remove(p.id)} aria-label={"Manage "+p.name}>
            {p.ready && <Check size={15}/>}<span>{p.name}</span><UserMinus size={15}/>
          </button>)}
        </div>}
        {room.game && (!me.ready ?
          <button className="join-primary" onClick={()=>me.bot && pick(me.bot,true)}>Ready up</button> :
          <button className="join-primary" disabled={!!waiting.length} onClick={()=>send("start",{count:room.players.length})}>
            {waiting.length?"Waiting for "+waiting.length:<><Play size={19} fill="currentColor"/>Start on TV</>}
          </button>)}
        {error && <div role="alert">{error}</div>}
      </div>
    </fieldset>
  </div>;
}
