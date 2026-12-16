import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { QrCode, RefreshCw, X } from "lucide-react";
import { validId, validToken } from "../join/invite";

type Room = { id: string; capacity: number; players: { id: string; name: string }[] };
type Invite = { code: string; qrCode: string; joinUrl: string; expiresAt: number };
type Session = { room: Room; invite: Invite; hostToken: string };
const api = "/api/pairing/rooms";
const key = "arcade.host.v1";

export function Host() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [session, setSession] = useState<Session>();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [seconds, setSeconds] = useState(0);
  const id = session?.room.id;
  const token = session?.hostToken;
  const expiry = session?.invite.expiresAt;

  function remember(next?: Session) {
    setSession(next);
    try {
      if (next) sessionStorage.setItem(key, JSON.stringify(next));
      else sessionStorage.removeItem(key);
    } catch { /* The room still works in memory. */ }
  }

  useEffect(() => {
    function restore() {
      try {
        const saved = JSON.parse(sessionStorage.getItem(key) ?? "null");
        if (validId(saved?.room?.id) && validToken(saved.hostToken) && saved.invite?.qrCode?.startsWith("data:image/png;")) {
          setSession(saved);
        }
      } catch { /* No previous room to resume. */ }
    }
    restore();
    window.addEventListener("pageshow", restore);
    return () => window.removeEventListener("pageshow", restore);
  }, []);

  useEffect(() => {
    if (!open || !id || !token || !expiry || busy) return;
    const controller = new AbortController();
    let poll: number;
    async function refresh() {
      try {
        const response = await fetch(`${api}/${id}`, {
          headers: { Authorization: `Bearer ${token}` }, signal: controller.signal,
        });
        if ([401, 403, 404, 410].includes(response.status)) {
          remember();
          setError("That room has closed. Create a new one to keep pairing.");
          return;
        }
        if (!response.ok) throw new Error();
        const { room } = await response.json();
        setSession(current => current && current.room.id === id ? { ...current, room } : current);
        setError("");
      } catch {
        if (!controller.signal.aborted) setError("Reconnecting to the room…");
      }
      if (!controller.signal.aborted) poll = window.setTimeout(refresh, 2500);
    }
    void refresh();
    function tick() { setSeconds(Math.max(0, Math.ceil((expiry! - Date.now()) / 1000))); }
    tick();
    const clock = window.setInterval(tick, 1000);
    return () => { controller.abort(); clearTimeout(poll); clearInterval(clock); };
  }, [id, token, open, expiry, busy]);

  async function update(action: "create" | "renew" | "end") {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(action === "create" ? api : `${api}/${id}${action === "renew" ? "/invite" : ""}`, {
        method: action === "end" ? "DELETE" : "POST",
        headers: action === "create" ? { "Content-Type": "application/json" } : { Authorization: `Bearer ${token}` },
        body: action === "create" ? "{}" : undefined,
      });
      if (!response.ok) throw new Error();
      if (action === "end") {
        remember();
        dialog.current?.close();
      } else {
        const data = await response.json();
        remember(action === "renew" && session ? { ...session, invite: data.invite } : data);
      }
    } catch {
      setError("Couldn’t update the room. Check your connection and try again.");
    } finally { setBusy(false); }
  }

  return <>
    <button className="host-button" onClick={() => {
      dialog.current?.showModal();
      setOpen(true);
      if (!session) void update("create");
    }}><QrCode size={19}/>{session ? "My room" : "Host room"}</button>
    <dialog className="game-dialog host-dialog" ref={dialog} aria-labelledby="room-title" onClose={() => setOpen(false)}>
      <button className="close-game" aria-label="Hide room" onClick={() => dialog.current?.close()}><X/></button>
      <h2 id="room-title">Join my room</h2>
      <p>Scan with your phone or enter the room code.</p>
      {session && <>
        {seconds > 0 && session.invite.code && <div className="host-code">
          <small>Room code</small>
          <strong>{session.invite.code.slice(0,4)} {session.invite.code.slice(4)}</strong>
        </div>}
        {seconds > 0 ? <Image unoptimized src={session.invite.qrCode} alt="Room invitation QR code" width={205} height={205}/> :
          <p>Invite expired</p>}
        <button className="refresh-code" disabled={busy} onClick={() => update("renew")}>
          <RefreshCw size={16}/>New code {seconds > 0 && `· ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`}
        </button>
        {["localhost","127.0.0.1","[::1]"].includes(new URL(session.invite.joinUrl).hostname) &&
          <p>For phone access, open this page on your laptop’s Wi-Fi address and create a new room.</p>}
        <h3 aria-live="polite">Players · {session.room.players.length}/{session.room.capacity}</h3>
        {session.room.players.map(player => <div key={player.id}>{player.name}</div>)}
        <p>Pairing only. Multiplayer games are in development.</p>
        <button className="end-room" disabled={busy} onClick={() => update("end")}>End room</button>
      </>}
      {busy && <p role="status">Updating room…</p>}
      {error && <p role="alert">{error}</p>}
      {!session && !busy && <button className="play" onClick={() => update("create")}>Create room</button>}
    </dialog>
  </>;
}
