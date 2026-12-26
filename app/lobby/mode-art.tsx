import { Check } from "lucide-react";
import type { Mode } from "@/lib/pairing/lobby";

// Small animated illustrations keep the setup screen independent of WebGL.
function Console({x, double, color}:{x:number; double:boolean; color:string}) {
  return <g transform={`translate(${x} 92)`}>
    <ellipse cy="47" rx="74" ry="7" fill="#251535" opacity=".18"/>
    <rect x="-67" y="-49" width="134" height="90" rx="11" fill="#121021" stroke="#fff9" strokeWidth="2"/>
    <rect x="-60" y="-42" width="120" height="76" rx="6" fill="#292640"/>
    <path d="M-60 30L53 -42H19L-60 5M-3 34L60 -9V-19L-20 34" fill="#ffffff09"/>
    <circle cy="-45.5" r="1.6" fill="#70ffce"/>
    <path d="M-77 40H77Q77 49 66 49H-66Q-77 49-77 40" fill="#676275"/>
    <rect x="-77" y="38" width="154" height="5" rx="2" fill="#fff9ef"/>
    {Array.from({length:double?2:1},(_,i)=><g key={i} transform={double?`translate(${i?26:-26} 0) scale(.78)`:"scale(1.1)"}>
      <g className="mode-face">
        <rect x="-30" y="-27" width="60" height="49" rx="14" fill={i?"#fff6e0":color}/>
        <rect x="-25" y="-19" width="50" height="31" rx="8" fill="#161422"/>
        <path className="mode-eyes" d="M-10 -9V2M10 -9V2" stroke="#fff" strokeWidth="7" strokeLinecap="round"/>
      </g>
    </g>)}
  </g>;
}

function Pad({x,y,tilt,color}:{x:number;y:number;tilt:number;color:string}) {
  return <g transform={`translate(${x} ${y}) rotate(${tilt})`}>
    <g className="mode-pad">
      <rect x="-41" y="-18" width="82" height="44" rx="11" fill="#191725"/>
      <rect x="-41" y="-22" width="82" height="44" rx="11" fill="#302e42" stroke="#fff" strokeWidth="2"/>
      <path d="M-29 0h16m-8 -8v16" stroke="#fff" strokeWidth="6" strokeLinecap="round"/>
      <circle cx="15" cy="5" r="5" fill="#fff"/><circle cx="26" cy="-4" r="6" fill={color}/>
      <rect x="-7" y="15" width="14" height="2" rx="1" fill="#ffffff90"/>
    </g>
  </g>;
}

export function ModeArt({mode,chosen}:{mode:Mode | "Solo";chosen:boolean}) {
  const solo=mode==="Solo", couch=mode==="Couch", hybrid=mode==="Hybrid";
  return <span className="mode-art" aria-hidden="true">
    <svg viewBox="0 0 360 208" fill="none" className="mode-scene">
      <circle cx="180" cy="105" r="125" fill="#ffffff20"/>
      <circle cx="180" cy="105" r="94" stroke="#ffffff68" strokeWidth="2" strokeDasharray="4 9"/>
      <path d="M20 159Q180 127 340 159M45 182Q180 149 315 182" stroke="#fff5" strokeWidth="2"/>
      {solo || couch ? <g transform="translate(-45 -31) scale(1.25)"><Console x={180} double={couch} color="#ffda29"/></g> : <>
        <path className="mode-signal" d="M130 52Q180 -5 230 52" stroke="#fff" strokeWidth="5" strokeLinecap="round" strokeDasharray="3 12"/>
        <Console x={95} double={hybrid} color="#ffda29"/>
        <Console x={265} double={hybrid} color="#ff7463"/>
      </>}
      {solo && <>
        <Pad x={235} y={152} tilt={-12} color="#70ffce"/>
        <path className="mode-face" d="M69 51v30M54 66h30M288 94v17m-9-9h18" stroke="#fff" strokeWidth="6" strokeLinecap="round"/>
      </>}
      {(couch || hybrid) && <>
        <Pad x={couch?91:65} y={152} tilt={-13} color="#ffdb2a"/>
        <Pad x={couch?269:295} y={152} tilt={13} color="#ff7061"/>
      </>}
      {hybrid && <Pad x={165} y={165} tilt={3} color="#86eaff"/>}
    </svg>
    <i>{chosen && <Check size={18}/>}</i>
  </span>;
}
