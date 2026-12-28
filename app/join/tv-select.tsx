import { Check } from "lucide-react";
import type { Lobby } from "@/lib/pairing/lobby";
import { channelIds, tvGames } from "../tv/catalogue";

export type Command = (action:string, options?:Record<string, unknown>)=>void;
export function ChannelSelect({room,send}:{room:Lobby;send:Command}) {
  return <div className="channels">
    {channelIds.map(id=>{
      const game = tvGames[id];
      const selected = id===room.game;
      const full = room.players.length>game.capacity;
      return <button key={id} aria-pressed={selected} disabled={full}
        style={{backgroundImage:"linear-gradient(0deg,#100b07ee,transparent 90%),url(/previews/"+game.image+".jpg)"}}
        onClick={()=>!selected && send("select",{game:id})}>
        {selected && <Check size={20}/>}
        <span>{game.name}{full && <small>2 players max</small>}</span>
      </button>;
    })}
  </div>;
}
