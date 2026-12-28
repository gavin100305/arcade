import Image from "next/image";
import { Crown, Check } from "lucide-react";
import type { Lobby } from "@/lib/pairing/lobby";

export function Roster({room}:{room:Lobby}) {
  return <ul className="tv-roster" aria-live="polite">{room.players.map(player=>
    <li key={player.id}>
      <Image width={88} height={88} unoptimized alt="" src={"/avatars/"+(player.bot ?? player.profile?.avatar ?? "wave")+"-happy.webp"}/>
      <b>{player.name}</b>
      {player.seat==="host" && <Crown aria-label="Host"/>}
      <span>{player.ready ? <><Check/>Ready</> : room.game?"Picking":"Joined"}</span>
    </li>)}</ul>;
}
