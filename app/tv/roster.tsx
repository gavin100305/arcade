import Image from "next/image";
import { Crown, Check, Smartphone } from "lucide-react";
import { teams, type Avatar } from "../profile/guest";
import type { Lobby } from "@/lib/pairing/lobby";

function artwork(bot:Avatar) {
  return (teams.Racing.some(id=>id===bot)?"/karts/":"/players/")+bot+".webp";
}

export function Roster({room}:{room:Lobby}) {
  return <ul className="tv-roster" aria-live="polite">{room.players.map(player=>{
    const bot=player.bot ?? player.profile?.avatar ?? "wave";
    return <li key={player.id} data-ready={!!player.ready}>
      <div className="tv-actor">
        <Image key={bot} width={420} height={420} unoptimized loading="eager" alt="" src={artwork(bot)}/>
      </div>
      <b>{player.seat==="host" && <Crown aria-label="Host"/>}<span>{player.name}</span></b>
      <small>{player.ready ? <><Check/>Ready</> : <><Smartphone/>{room.game?"Choosing":"Joined"}</>}</small>
    </li>;
  })}</ul>;
}
