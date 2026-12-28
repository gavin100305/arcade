import { useState } from "react";
import { LogOut, Smartphone, WifiOff } from "lucide-react";
import { trackNames, type Lobby } from "@/lib/pairing/lobby";
import type { Session } from "../lobby/session";
import { tvGames } from "./catalogue";
import { Frame } from "./frame";
import { Roster } from "./roster";
import { SignalArt } from "./signal";
import { Ticket } from "./ticket";

type Props = {
  room:Lobby; invite:Session["invite"]; seconds:number;
  busy:boolean; error:string; offline:boolean;
  renew:()=>void; end:()=>void;
};
export function Lounge({room,invite,seconds,busy,error,offline,renew,end}:Props) {
  const [confirm,ask]=useState(false);
  const game=room.game && room.game!=="Bowling" ? tvGames[room.game] : null;
  const count=room.players.length;
  const full=count===(game?.capacity ?? 4);
  const details = [
    room.game==="Racing" && trackNames[room.track ?? "keys"],
    room.game==="Racing" && room.laps+" lap"+(room.laps===1?"":"s"),
    room.game==="Boxing" && (room.boxingRounds===1?"1 round":"Best of "+room.boxingRounds),
    game && (count===1 || (room.game==="Dodgeball" && count<4)) && room.tv?.level+" CPU",
  ].filter(Boolean).join(" · ");
  const status=!count ? "First phone hosts. Friends scan the same code to join." :
    room.players.every(p=>p.ready) ? "Everyone is ready. Start from the host phone." :
    game ? "Pick your bot and ready up on your phone." : "Choose a game on the host phone.";
  return <Frame actions={!confirm && <button className="tv-tool" data-back onClick={()=>ask(true)}><LogOut/>End room</button>}>
    {confirm ? <section className="tv-stage">
      <div><h1>End this <span>room?</span></h1><p>All phones will disconnect.</p>
        <div className="tv-actions">
          <button className="tv-primary" autoFocus data-back disabled={busy} onClick={()=>ask(false)}>Keep playing</button>
          <button disabled={busy} onClick={end}>Disconnect everyone</button>
        </div>
      </div>
    </section> : <section className="tv-stage" data-full={full}>
      {game && <div aria-hidden="true" key={game.image} className="tv-scene"
        style={{backgroundImage:"url(/previews/"+game.image+".jpg)"}}/>}
      <div className="tv-lineup" data-invite={!count}>
        {!count && <SignalArt/>}
        <h1>{game ? <>{game.name}<span>.</span></> : count ? <>You’re <span>in.</span></> : <>Scan to <span>play.</span></>}</h1>
        {!count ? <p>Scan the code with your phone’s camera, or open the link and enter the eight digits.</p> :
          <>{details && <p>{details}</p>}
          <Roster room={room}/></>}
      </div>
      {!full &&
        <Ticket {...{invite,seconds,busy,renew}}/>}
    </section>}
    <div className="tv-status" role="status">{offline?<><WifiOff/>Reconnecting to the room…</>:error || <><Smartphone/>{status}</>}</div>
  </Frame>;
}
