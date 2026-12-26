"use client";

import { useEffect, useRef, useState } from "react";

export function LostBot() {
  const eyes = useRef<SVGGElement>(null);
  const [pulse, setPulse] = useState(0);
  useEffect(() => {
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    function look(event: PointerEvent) {
      if (motion.matches || event.pointerType !== "mouse") return;
      const x = (event.clientX / innerWidth - .5) * 42;
      const y = (event.clientY / innerHeight - .42) * 23;
      eyes.current?.setAttribute("transform", "translate(" + x + " " + y + ")");
    }
    window.addEventListener("pointermove", look, { passive: true });
    return () => window.removeEventListener("pointermove", look);
  }, []);

  return <div className="lost-stage">
    <svg viewBox="0 0 900 360" aria-hidden="true" fill="none" strokeLinejoin="round" strokeLinecap="round">
      <defs>
        <linearGradient id="bot-gold" x2="0" y2="1">
          <stop stopColor="#fff5ac"/><stop offset=".16" stopColor="#ffe454"/>
          <stop offset=".65" stopColor="#ffce13"/><stop offset="1" stopColor="#ee8904"/>
        </linearGradient>
        <linearGradient id="bot-glass" x1=".1" x2=".7" y2="1">
          <stop stopColor="#554d4c"/><stop offset=".38" stopColor="#211d20"/>
          <stop offset=".48" stopColor="#171518"/><stop offset=".49" stopColor="#0b090b"/><stop offset="1" stopColor="#231f20"/>
        </linearGradient>
        <radialGradient id="bot-red" cx=".34" cy=".22" r=".8">
          <stop stopColor="#ffc5a3"/><stop offset=".34" stopColor="#ff5543"/><stop offset="1" stopColor="#b31527"/>
        </radialGradient>
        <radialGradient id="bot-shadow"><stop stopColor="#1a0d03" stopOpacity=".34"/><stop offset="1" stopColor="#1a0d03" stopOpacity="0"/></radialGradient>
        <path id="lost-four" fillRule="evenodd" d="M12 133 101 8Q106 1 115 1H170Q180 1 180 12V131H201Q211 131 211 142V181Q211 190 201 190H180V226Q180 237 169 237H125Q113 237 113 226V190H14Q3 190 3 179V153Q3 145 12 133ZM72 131H114V67Z"/>
        <g id="lost-key">
          <use href="#lost-four" y="12" fill="var(--key-shadow)" stroke="var(--key-shadow)" strokeWidth="6"/>
          <use href="#lost-four" fill="var(--key-face)" stroke="var(--key-edge)" strokeWidth="5"/>
          <path d="M20 133 107 12Q110 8 116 8H167" stroke="white" opacity=".27" strokeWidth="3"/>
        </g>
        <g id="bot-ear">
          <rect x="296" y="139" width="32" height="82" rx="15" fill="#2b2626" stroke="#120f10" strokeWidth="4"/>
          <rect x="291" y="150" width="18" height="60" rx="8" fill="url(#bot-gold)"/>
          <path d="M295 160V190" stroke="#fff0aa" strokeWidth="3"/>
        </g>
        <path id="lost-cord" d="M-650 78H-64C90 78 42 290 146 293C277 296 157 105 121 221C87 334 236 367 303 318"/>
        <path id="bot-star" d="M0-20Q2-3 17 0Q2 3 0 20Q-3 3-17 0Q-3-3 0-20Z"/>
        <path id="visor-heart" d="M0 15-18-3V-13H-6L0-6 6-13H18V-3Z"/>
      </defs>
      <ellipse cx="450" cy="325" rx="152" ry="16" fill="url(#bot-shadow)" className="lost-shadow"/>
      <g className="lost-wire">
        <use href="#lost-cord" stroke="#151214" strokeWidth="15"/>
        <use href="#lost-cord" stroke="#433e3e" strokeWidth="8" y="-1.5"/>
        <use href="#lost-cord" stroke="#807875" strokeWidth="2" y="-4"/>
        <g transform="translate(303 318) rotate(-32)">
          <path d="M63-8 71-16M66 1H79M62 10 70 18" stroke="#ff574b" strokeWidth="4"/>
          <rect x="25" y="-10" width="26" height="20" rx="4" fill="#bbb5aa" stroke="#2a2421" strokeWidth="3"/>
          <path d="M38-5H43M38 4H43" stroke="#292524" strokeWidth="3"/>
          <rect x="-7" y="-11" width="18" height="22" rx="5" fill="#292426"/>
          <rect x="4" y="-16" width="30" height="32" rx="7" fill="url(#bot-gold)" stroke="#382518" strokeWidth="3"/>
          <path d="M13-7V7M20-7V7" stroke="#a75c06" strokeWidth="3"/>
        </g>
      </g>
      <g transform="translate(58 56) rotate(-9 104 125)"><use className="lost-digit" href="#lost-key"/></g>
      <g transform="translate(630 56) rotate(9 104 125)"><use className="lost-digit last" href="#lost-key"/></g>
      <g className="lost-stars" fill="#ffb824">
        <use href="#bot-star" x="251" y="46"/><use href="#bot-star" x="683" y="282"/>
        <use href="#bot-star" x="595" y="72" fill="#ff574b"/>
        <use href="#bot-star" x="855" y="168" fill="#ff574b"/>
      </g>
      <g className="lost-float">
        <g key={pulse} className={pulse ? "lost-reboot" : "lost-arrival"}>
          <g className="lost-antenna">
            <path d="M448 101Q449 64 434 45" stroke="#231d20" strokeWidth="13"/>
            <path d="M445 92Q446 64 432 45" stroke="#827a73" strokeWidth="3"/>
            <circle cx="432" cy="37" r="19" fill="url(#bot-red)"/>
            <path d="M396 40 381 37M405 18 396 7M458 23 471 13" stroke="var(--brand-signal-red)" strokeWidth="6"/>
          </g>
          <use href="#bot-ear"/><use href="#bot-ear" transform="translate(900 0) scale(-1 1)"/>
          <rect x="314" y="87" width="272" height="194" rx="71" fill="#c9760b"/>
          <rect x="314" y="82" width="272" height="191" rx="71" fill="url(#bot-gold)" stroke="#ffc233" strokeWidth="3"/>
          <path d="M336 120Q354 90 395 91H492" stroke="#fffa" strokeWidth="7"/>
          <rect x="329" y="116" width="242" height="132" rx="46" fill="#171316" stroke="#b6740b" strokeWidth="4"/>
          <rect x="338" y="124" width="224" height="114" rx="39" fill="url(#bot-glass)" stroke="#514745" strokeWidth="2"/>
          <path d="M407 119H493" stroke="#fff8dc" strokeWidth="8"/>
          <g ref={eyes} fill="#fffbee" className="lost-look">
            <g className="lost-blink">
              <rect x="387" y="155" width="25" height="51" rx="11" transform="rotate(-9 399 180)"/>
              <rect x="488" y="155" width="25" height="51" rx="11" transform="rotate(9 500 180)"/>
            </g>
          </g>
          {pulse > 0 && <g className="lost-hearts" fill="#ff5955">
            <use href="#visor-heart" x="399" y="182"/><use href="#visor-heart" x="500" y="182"/>
          </g>}
          <path d="M435 258h30" stroke="#a26911" strokeWidth="5"/>
        </g>
      </g>
    </svg>
    <button type="button" aria-label="Wake up the Arcade bot" onClick={() => setPulse(n => n + 1)}/>
  </div>;
}
