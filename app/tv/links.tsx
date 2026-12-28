import { Check, Radio } from "lucide-react";
import Image from "next/image";
import type { Seat } from "@/lib/pairing/lobby";
import { SignalArt } from "./signal";

export function TVLinks({players,stages,game}:{players:Pick<Seat,"id"|"name"|"bot"|"cpu">[];stages:string[];game:string}) {
  const phones=players.map((p,i)=>({ ...p,stage:stages[i] ?? "Waiting for phone" })).filter(p=>!p.cpu);
  const connections=phones.map(p=>p.stage==="Connected" || p.stage==="Via server");
  const count=connections.filter(Boolean).length;
  return <section className="tv-links" role="status">
    <div>
      <SignalArt/>
      <small>{game} · {count} of {phones.length} linked</small>
      <h2>{count===phones.length?"Getting ready":"Linking phones"}<span>.</span></h2>
      <p>Keep each controller open. If your phone goes offline, tap Retry on that phone.</p>
    </div>
    <ul>{phones.map((p,i)=><li key={p.id} data-linked={connections[i]}>
      <Image width={96} height={96} unoptimized alt="" src={"/avatars/"+(p.bot ?? "wave")+"-happy.webp"}/>
      <div><b>{p.name}</b><span>{p.stage}</span></div>
      {connections[i]?<Check/>:<Radio/>}
    </li>)}</ul>
  </section>;
}
