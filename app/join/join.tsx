"use client";

import { InstallButton } from "../install";
import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Check, Gamepad2, Radio, ScanLine } from "lucide-react";
import { loadGuest, nickname, validName, type Guest } from "../profile/guest";
import { forgetMembership, newBearer, parseInvite, readMembership, saveMembership, type Membership } from "./invite";
import type { Identity, Lobby } from "@/lib/pairing/lobby";
import { Portrait } from "../profile/profile";
import { Seat } from "./seat";
import { Scanner } from "./scanner";

type PairTarget = { id:string; name:string; profile:Identity };
type Invite = NonNullable<ReturnType<typeof parseInvite>>;
type Player = { id: string; name: string; color: string };
const messages: Record<string, string> = {
  room_closed: "The host closed this room. Scan a new invite to play.",
  room_not_found: "This room has expired. Ask the host for a new invite.",
  invite_expired: "This invite has expired. Scan the latest QR on the host’s screen.",
  screen_full: "This player is unavailable. Scan the latest QR on your laptop.",
  room_full: "This room is full. Try again when a spot opens.",
  invalid_player: "Your spot has been released. Scan the host’s QR to rejoin.",
  invalid_name: "Enter a player name of up to 24 characters on one line.",
  storage_unavailable: "The room service is temporarily unavailable. Try again shortly.",
  room_busy: "The room is busy. Try again in a moment.",
};

export function Join() {
  const [guest, setGuest] = useState<Guest | null>(null);
  const [name, setName] = useState("");
  const [invite, setInvite] = useState<Invite | null>(null);
  const [seats,setSeats] = useState<PairTarget[] | null>();
  const [seatId,setSeatId] = useState("");
  const selected = seats?.find(s=>s.id===seatId);
  const [initialLobby, setInitialLobby] = useState<Lobby>();
  const [player, setPlayer] = useState<Player | null>(null);
  const [membership, setMembership] = useState<Membership | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const lock = useRef(false);
  const accept = useCallback((raw: string) => {
    const next = parseInvite(raw, location.origin);
    if (!next || lock.current) return false;
    setBusy(false);
    setInitialLobby(undefined);
    setPlayer(null);
    setSeats(undefined);
    setInvite(next);
    setMembership(readMembership(next.room));
    setNotice("");
    return true;
  }, []);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const profile = loadGuest();
      setGuest(profile);
      setName(profile?.username ?? nickname());
      readLocation();
    });
    function readLocation() {
      if (location.hash || location.search) {
        if (!accept(location.href)) setNotice("This invite link is incomplete. Scan the host’s QR again.");
      } else setMembership(readMembership());
    }
    window.addEventListener("hashchange", readLocation);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("hashchange", readLocation);
    };
  }, [accept]);

  const reconnect = !!membership?.playerId && !player;
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (!membership?.playerId || !reconnect) return;
    const current = membership;
    const controller = new AbortController();
    async function restore() {
      setBusy(true);
      try {
        const response = await fetch(`/api/pairing/rooms/${current.room}/players/${current.playerId}`, {
          headers: { Authorization: `Bearer ${current.bearer}` }, signal: controller.signal, cache: "no-store",
        });
        const result = await response.json();
        if (controller.signal.aborted) return;
        if (!response.ok) {
          if ([401,404,410].includes(response.status)) { forgetMembership(current.room); setMembership(null); }
          setNotice(messages[result.error?.code] ?? "Couldn’t restore your spot. Try again.");
          return;
        }
        history.replaceState(history.state, "", "/join");
        setPlayer(result.player);
        setInvite(null);
        setNotice(invite ? `This phone is already paired as ${result.player.name}.` : "");
      } catch {
        if (!controller.signal.aborted) setNotice("Check your connection and try again.");
      } finally { if (!controller.signal.aborted) setBusy(false); }
    }
    void restore();
    return () => controller.abort();
  }, [membership, reconnect, retry, invite]);

  useEffect(()=>{
    if (!invite || reconnect) return;
    const controller = new AbortController();
    fetch(`/api/pairing/rooms/${invite.room}/players`, {
      headers:{ Authorization:"Bearer "+invite.invite }, signal:controller.signal, cache:"no-store",
    }).then(async res=>{
      const data = await res.json();
      if (controller.signal.aborted) return;
      if (!res.ok) { setNotice(data.error.message); return; }
      setSeats(data.seats);
      setSeatId(data.seats?.[0]?.id ?? "");
    }).catch(()=>{ if (!controller.signal.aborted) setNotice("Couldn’t load players. Try scanning again."); });
    return ()=>controller.abort();
  },[invite,reconnect]);

  async function join() {
    if (lock.current || !invite) return;
    if (seats===undefined || (seats && !selected)) return;
    if (!selected && !validName(name)) { setNotice(messages.invalid_name); return; }
    lock.current = true;
    setBusy(true);
    setNotice("");
    try {
      const entry = readMembership(invite.room) ?? { room: invite.room, bearer: newBearer() };
      try { saveMembership(entry); }
      catch { setNotice("Allow session storage in this browser so Arcade can save your spot."); return; }
      const response = await fetch(`/api/pairing/rooms/${entry.room}/players`, {
        signal: AbortSignal.timeout(12000),
        method: "POST", headers: { Authorization: `Bearer ${entry.bearer}`, "Content-Type": "application/json" },
        body: JSON.stringify({ inviteToken: invite.invite, name: selected?.name ?? name.trim(), seatId:selected?.id, profile: { avatar: guest?.avatar ?? "wave", expression: guest?.expression, favourites: guest?.favourites } }),
      });
      const result = await response.json();
      if (!response.ok) { setNotice(messages[result.error?.code] ?? "Couldn’t join the room. Try again."); return; }
      const saved = { ...entry, playerId: result.player.id };
      saveMembership(saved);
      setInitialLobby(result.lobby);
      setPlayer(result.player);
      setMembership(saved);
      setInvite(null);
      history.replaceState(history.state, "", "/join");
    } catch { setNotice("Couldn’t finish joining. Check your connection and try again."); }
    finally { lock.current = false; setBusy(false); }
  }

  function reset() {
    setInitialLobby(undefined);
    setPlayer(null); setMembership(null); setInvite(null); setNotice("");
    history.replaceState(history.state, "", "/join");
  }

  const disconnected = useCallback(() => {
    if (!membership || lock.current) return;
    forgetMembership(membership.room);
    reset();
    setNotice("Your spot is no longer active. Scan a new invite to join.");
  }, [membership]);

  async function leave() {
    if (!membership || lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      const response = await fetch(`/api/pairing/rooms/${membership.room}/players/${membership.playerId}`, {
        method: "DELETE", headers: { Authorization: `Bearer ${membership.bearer}` },
      });
      if (!response.ok && ![401,404,410].includes(response.status)) throw new Error();
      forgetMembership(membership.room);
      reset();
    } catch { setNotice("Couldn’t leave the room. Check your connection and try again."); }
    finally { lock.current = false; setBusy(false); }
  }

  const identified = !!(invite || reconnect || player);
  const avatar = guest?.avatar ?? "wave";
  return <main className="join-shell" data-paired={player ? "" : undefined}>
    <header className="join-bar"><Link href="/" prefetch={false} aria-label="Arcade home"><span className="join-logo" aria-hidden="true"><i/></span> Arcade</Link>{identified ? <span><Radio size={16}/> Controller</span> : <InstallButton />}</header>
    <section className="join-layout" aria-labelledby="join-title">
      <div className="join-intro">
        <h1 id="join-title">{player ? <>You’re <em>in.</em></> : <>Join the <em>room.</em></>}</h1>
        <p>{player ? "Pick your bot and ready up. Keep this tab open for your controls." : reconnect ? "Reconnect to the room on the host’s screen." : invite ? seats?.length === 1 ? "Confirm the player shown on this phone." : seats ? "Choose your player on this laptop." : "Check your player name before joining the room." : "Use the QR or 8-digit code under Pair phone on your laptop."}</p>
        {!identified && <Link prefetch={false} className="join-library" href="/games?console=1"><Gamepad2 aria-hidden size={21}/> Game library <ArrowRight aria-hidden size={18}/></Link>}
      </div>
      <section className="join-panel" aria-labelledby="join-panel-title">
        <div className="join-panelhead" aria-live="polite">{player ? <Check/> : identified ? <Gamepad2/> : <ScanLine/>}
          <h2 id="join-panel-title">{player ? "Room joined" : reconnect ? "Restore your spot" : invite ? "Your player" : "Choose how to join"}</h2>
        </div>
        {identified ? <>
          {!player && (!invite || seats===null) && <div className="join-portrait"><Image src={`/avatars/${avatar}-${guest?.expression.toLowerCase() ?? "focused"}.webp`} alt="" width={280} height={280}/></div>}
          {player ? <div className="join-member"><p><span className={'join-dot dot-' + player.color}/> {player.color} player</p>
            {membership && <Seat key={membership.playerId} initial={initialLobby} membership={membership} disconnected={disconnected}/>}
            <button className="join-back" disabled={busy} onClick={leave}>{busy ? "Leaving…" : "Leave room"}</button></div>
          : reconnect ? <><button className="join-primary" disabled={busy} onClick={() => setRetry(n => n + 1)}>{busy ? "Reconnecting…" : "Reconnect"}</button>
            <button className="join-back" onClick={reset} disabled={busy}><ArrowLeft size={16}/> Use another invite</button></>
          : <form onSubmit={event => { event.preventDefault(); void join(); }}>
            {seats===undefined ? (!notice && <p>Checking the invite…</p>) : seats ? <div className="pair-targets">
              {seats.length===0 && <p>All players are paired. Add a player on the laptop and scan again.</p>}
              {seats.length === 1 && selected ? <div className="pair-confirm">
                <Portrait id={selected.profile.avatar} face={selected.profile.expression} />
                <strong>{selected.name}</strong>
              </div> : seats.map(s=><button key={s.id} type="button" aria-pressed={s.id===seatId} onClick={()=>setSeatId(s.id)}>
                <Portrait id={s.profile.avatar} face={s.profile.expression}/>{s.name}{s.id===seatId && <Check size={17}/>}
              </button>)}
            </div> : <><label htmlFor="player-name">Player name</label><input id="player-name" required maxLength={48} value={name} onChange={e => setName(e.target.value)} autoComplete="nickname" disabled={busy}/></>}
            <button className="join-primary" disabled={busy || seats===undefined || (!!seats && !selected)}>{busy ? "Connecting…" : seats ? "Pair phone" : "Join room"} <ArrowRight/></button>
            <button className="join-back" type="button" onClick={reset} disabled={busy}><ArrowLeft size={16}/> Use another invite</button>
          </form>}
        </> : <Scanner accept={accept}/>}
        {notice && <p className="join-notice" role="status">{notice}</p>}
      </section>
    </section>
  </main>;
}
