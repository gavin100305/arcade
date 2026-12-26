import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Check, Copy, RefreshCw, X } from "lucide-react";
import type { Seat } from "@/lib/pairing/lobby";
import { Portrait } from "../profile/profile";
import { copyText } from "./clipboard";
import type { SeatInvite } from "./session";

export function PlayerTicket({ player, invite, busy, error, renew, keyboard, close }: {
  player: Seat;
  invite?: SeatInvite;
  busy: boolean;
  error: string;
  keyboard?: () => void;
  renew: () => void;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [seconds, setSeconds] = useState(0);
  const [copied, setCopied] = useState(false);
  const fallback = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);

  useEffect(() => {
    function tick() {
      setSeconds(Math.max(0, Math.ceil(((invite?.expiresAt ?? 0) - Date.now()) / 1000)));
    }
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [invite]);

  async function copyCode() {
    if (!invite) return;
    if (await copyText(invite.code)) setCopied(true);
    else {
      fallback.current?.focus();
      fallback.current?.select();
    }
  }

  const digits = invite?.code.replace(/^(\d{4})(\d{4})$/, "$1 $2") ?? "";
  return <dialog ref={dialog} className="invite-ticket player-ticket" aria-labelledby="player-ticket-title"
    onCancel={event => { event.preventDefault(); if (!busy) close(); }}>
    <button className="close-ticket" aria-label="Close pairing" onClick={close} disabled={busy}><X /></button>
    {player.paired ? <div className="ticket-success" role="status">
      <div className="ticket-avatar">
        <Portrait id={player.bot ?? player.profile?.avatar ?? "wave"}/>
        <span><Check size={20} strokeWidth={3.5}/></span>
      </div>
      <h2 id="player-ticket-title">Phone connected</h2>
      <p>{player.name} can now use their phone to play.</p>
      <button className="ticket-done" onClick={close}>Done</button>
    </div> : <>
      <h2 id="player-ticket-title">Pair phone</h2>
      <p className="ticket-owner">{busy ? "Creating an invite…" : <>Player · <b>{player.name}</b></>}</p>
      {keyboard && <button className="ticket-done" onClick={keyboard} disabled={busy}>Use this keyboard</button>}
      {invite && seconds > 0 && <>
        <Image src={invite.qrCode} unoptimized alt={`QR code for ${player.name}`} width={306} height={306} />
        <label htmlFor="seat-pairing-code">Player code</label>
        <div className="seat-code">
          <input id="seat-pairing-code" ref={fallback} value={digits} readOnly onFocus={event => event.currentTarget.select()} />
          <button aria-label="Copy player code" onClick={copyCode} disabled={busy}>{copied ? <Check size={18} /> : <Copy size={18} />}</button>
          <span className="sr-only" role="status">{copied ? "Player code copied" : ""}</span>
        </div>
      </>}
      {invite && seconds === 0 && !busy && <p>This code expired. Generate a fresh one.</p>}
      {!busy && <button onClick={() => { setCopied(false); renew(); }}><RefreshCw size={16} /> {invite ? "New code" : "Generate code"}
        {seconds > 0 && ` · ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`}</button>}
      {error && <p role="alert">{error}</p>}
      <div className="ticket-stub">Scan with your camera, or open <strong>{invite ? new URL(invite.joinUrl).host : "Arcade"}/join</strong> on the phone and choose Enter phone code.</div>
    </>}
  </dialog>;
}
