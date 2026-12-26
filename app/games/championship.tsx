import { LockKeyhole } from "lucide-react";
import { Athlete } from "../crew";
import "./championship.css";

// A small stage in the sixth cartridge. The cup has the same visor as the
// Arcade mark. All layers are local, so revealing it needs no WebGL context.
function Cup() {
  return <svg viewBox="0 0 240 200" className="cup-award" fill="none">
    <defs>
      <linearGradient id="cup-gold">
        <stop stopColor="#b85206"/><stop offset=".12" stopColor="#ffb313"/>
        <stop offset=".24" stopColor="#fff994"/><stop offset=".34" stopColor="#ffdb33"/>
        <stop offset=".63" stopColor="#ffad02"/><stop offset=".81" stopColor="#de6803"/>
        <stop offset=".94" stopColor="#ffce25"/><stop offset="1" stopColor="#fff6a3"/>
      </linearGradient>
      <linearGradient id="cup-glass" x2=".3" y2="1">
        <stop stopColor="#56435b"/><stop offset=".38" stopColor="#241831"/><stop offset="1" stopColor="#110f20"/>
      </linearGradient>
    </defs>
    <path d="M74 47H40C42 84 65 97 97 99M166 47H200C198 84 175 97 143 99" stroke="#b3530d" strokeWidth="15" strokeLinejoin="round"/>
    <path d="M74 44H40C42 81 65 94 97 96M166 44H200C198 81 175 94 143 96" stroke="url(#cup-gold)" strokeWidth="11" strokeLinejoin="round"/>
    <path d="M44 45H67M41 52Q46 73 62 81M177 43H200M198 51L195 63" stroke="#fff7b8" strokeWidth="3" strokeLinecap="round"/>
    <path d="M106 111H134L130 142Q130 149 154 156V163H86V156Q110 149 110 142Z" fill="url(#cup-gold)"/>
    <rect x="102" y="124" width="36" height="8" rx="4" fill="url(#cup-gold)" stroke="#b86108"/>
    <path d="M60 31H180C179 89 164 118 120 123C76 118 61 89 60 31" fill="url(#cup-gold)"/>
    <path d="M67 40C69 75 75 94 97 109C86 90 84 67 84 40Z" fill="#fff" opacity=".32"/>
    <rect x="55" y="21" width="130" height="16" rx="8" fill="url(#cup-gold)"/>
    <path d="M62 24H177" stroke="#fff7ad" strokeWidth="4" strokeLinecap="round"/>
    <rect x="81" y="51" width="78" height="48" rx="15" fill="url(#cup-glass)" stroke="#ffde59" strokeWidth="3"/>
    <path className="cup-eyes" d="M105 68V82M135 68V82" stroke="white" strokeWidth="10" strokeLinecap="round"/>
    <rect x="74" y="158" width="92" height="27" rx="6" fill="url(#cup-glass)" stroke="#ffcf3b" strokeWidth="2"/>
    <rect x="96" y="164" width="48" height="15" rx="3" fill="url(#cup-gold)"/>
    <path d="M120 165L122 169L127 170L123 173L124 178L120 176L116 178L117 173L113 170L118 169Z" fill="#663217"/>
    <path className="cup-glint" d="M65 1L69 20L88 24L69 28L65 47L61 28L42 24L61 20Z" fill="white"/>
  </svg>;
}

export function Championship() {
  return <article className="cartridge championship" aria-label="Arcade Championship, coming soon">
    <div className="open-game">
      <div className="case-top" aria-hidden="true"><i/>ARCADE · 06<b/></div>
      <div className="screen" aria-hidden="true">
        <div className="cup-arena">
          <div className="cup-lights"/>
          <div className="cup-crowd"/>
          <div className="cup-stage"/>
          <div className="cup-left"><Athlete id="king"/></div>
          <div className="cup-right"><Athlete id="flare"/></div>
          <Cup/>
          <div className="cup-rain">{Array.from({length:22},(_,i)=>
            <i key={i} style={{left:(i*37%100)+"%",animationDelay:-(i*1.43%4)+"s",animationDuration:(3+i%5*.43)+"s"}}/>)}
          </div>
        </div>
      </div>
      <div className="case-base">
        <div><strong>Championship</strong><small>Coming soon</small></div>
        <div className="cup-lock"><LockKeyhole/></div>
      </div>
    </div>
  </article>;
}
