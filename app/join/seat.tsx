import { useEffect, useRef, useState } from "react";
import { Check, Crown, Hand } from "lucide-react";
import { teams, avatarName, type Avatar } from "../profile/guest";
import { useLandscapeController } from "./orientation";
import { Lineup } from "../lobby/lineup";
import { Portrait } from "../profile/profile";
import type { Lobby } from "@/lib/pairing/lobby";
import type { Membership } from "./invite";

export function Seat({ membership, disconnected }: { membership: Membership; disconnected: () => void }) {
  useLandscapeController();
  const [room, setRoom] = useState<Lobby>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const revision = useRef(0);
  const endpoint = `/api/pairing/rooms/${membership.room}/lobby?player=${membership.playerId}`;
  const me = room?.players.find(p => p.id === membership.playerId);

  useEffect(() => {
    if (busy) return;
    const controller = new AbortController();
    let timer: number;
    async function sync() {
      const current = revision.current;
      try {
        const response = await fetch(endpoint, {
          signal: controller.signal, headers: { Authorization: "Bearer " + membership.bearer },
        });
        if (controller.signal.aborted || current !== revision.current) return;
        if ([401,404,410].includes(response.status)) return disconnected();
        if (!response.ok) throw new Error();
        const data = await response.json();
        if (controller.signal.aborted || current !== revision.current) return;
        setRoom(data);
        setError(prev => prev === "Reconnecting…" ? "" : prev);
      } catch {
        if (!controller.signal.aborted) setError("Reconnecting…");
      }
      if (!controller.signal.aborted) timer = window.setTimeout(sync, 1800);
    }
    void sync();
    return () => { clearTimeout(timer); controller.abort(); };
  }, [busy, disconnected, endpoint, membership.bearer]);

  async function choose(bot?: Avatar, ready?: boolean) {
    if (busy || !room) return;
    revision.current++;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(endpoint, {
        method: "POST", headers: { Authorization: "Bearer " + membership.bearer, "Content-Type": "application/json" },
        body: JSON.stringify(bot ? { game: room.game, bot, ready } : { action: "wave" }),
      });
      const data = await response.json();
      if (response.ok) setRoom(data);
      else setError(data.error.message);
    } catch { setError("Couldn't update your pick. Try again."); }
    finally { setBusy(false); }
  }

  return <div className="seat">
    {room && <>
      <Lineup room={room}/>
      <div className="seat-controls">
      <h3>Screen {me?.screen ?? 1} · {room.game} · {me?.bot ? avatarName(me.bot) : "Pick a bot"}</h3>
      <div className="seat-bots">
        {teams[room.game].map(bot => <button key={bot} aria-label={avatarName(bot)}
          aria-pressed={me?.bot === bot} disabled={busy || room.players.some(p => p.id !== me?.id && p.bot === bot)}
          onClick={() => choose(bot, false)}><Portrait id={bot}/></button>)}
      </div>
      <button className="join-primary" disabled={busy || !me?.bot} aria-pressed={!!me?.ready}
        onClick={() => me?.bot && choose(me.bot,!me.ready)}>{me?.ready ? <><Check/>Ready · Undo</> : "Ready up"}</button>
      <button className="join-back" disabled={busy} onClick={() => choose()}><Hand size={18}/>Wave to everyone</button>
      </div>
      <div className="phone-roster">
        <strong><Crown size={16}/> Host · {room.host.name}</strong>
        {room.players.map(p => <div key={p.id}>
          <Portrait id={p.profile?.avatar ?? "wave"}/><b>{p.name}{me?.id === p.id && " (you)"}</b>
          <span>{p.ready ? "Ready" : "Choosing"}</span>
        </div>)}
      </div>
      <p aria-live="polite">{room.players.filter(p => p.ready).length} of {room.players.length} ready</p>
    </>}
    {error && <p role="alert">{error}</p>}
  </div>;
}
