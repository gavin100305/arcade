import Image from "next/image";
import "./signal.css";

// Purely decorative. The only scannable code is the room invitation.
export function SignalArt() {
  return <div className="tv-signal" aria-hidden="true">
    <div className="tv-mini-phone"><i/><i/><i/></div>
    <svg viewBox="0 0 180 90" fill="none">
      <path d="M0 49C49 -41 109 130 180 42" stroke="currentColor" opacity=".28" strokeWidth="4" strokeDasharray="3 10" strokeLinecap="round"/>
      <path className="tv-burst" d="M0 49C49 -41 109 130 180 42" pathLength="100" stroke="#ffba1a" strokeWidth="8" strokeDasharray="7 93" strokeLinecap="round"/>
    </svg>
    <div className="tv-mini-set">
      <Image src="/players/wave.webp" alt="" width={320} height={320} unoptimized loading="eager"/>
    </div>
  </div>;
}
