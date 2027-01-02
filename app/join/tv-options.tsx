import { boutLengths, raceModes, trackNames, type Lobby } from "@/lib/pairing/lobby";
import type { Command } from "./tv-select";

export function Options({room,send}:{room:Lobby;send:Command}) {
  const count=room.players.length;
  return <div className="tv-options">
    {room.game==="Racing" && <>
      <label>Track<select value={room.track ?? "keys"} onChange={e=>send("track",{track:e.target.value})}>
        {Object.entries(trackNames).map(([id,label])=><option key={id} value={id}>{label}</option>)}
      </select></label>
      <label>Mode<select value={room.weather ?? "day"} onChange={e=>send("track",{track:room.track ?? "keys",weather:e.target.value})}>
        {Object.entries(raceModes).map(([id,label])=><option key={id} value={id}>{label}</option>)}
      </select></label>
      <label>Laps<select value={room.laps ?? 1} onChange={e=>send("laps",{laps:Number(e.target.value)})}>
        {[1,2,3,4,5].map(n=><option key={n}>{n}</option>)}
      </select></label>
    </>}
    {room.game==="Boxing" && <label>Rounds<select value={room.boxingRounds ?? 3}
      onChange={e=>send("rounds",{rounds:Number(e.target.value)})}>
      {boutLengths.map(n=><option key={n} value={n}>{n===1?"1 round":"Best of "+n}</option>)}
    </select></label>}
    {(count===1 || (room.game==="Dodgeball" && count<4)) && <label>CPU<select value={room.tv?.level}
      onChange={e=>send("level",{level:e.target.value})}>
      {["Rookie","Pro","Champion"].map(name=><option key={name}>{name}</option>)}
    </select></label>}
  </div>;
}
