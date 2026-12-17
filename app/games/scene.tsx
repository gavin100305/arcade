import Image from "next/image";
import { useId } from "react";
import type { Game } from "./catalogue";
import "./scene.css";

export function Scenery({ id }: { id: Game["id"] }) {
  const uid = useId();
  const paint = (name: string) => `url(#${uid}-${name})`;
  const football = id === "football";
  const boxing = id === "boxing";
  return <svg viewBox="0 0 600 340" className="scenery" preserveAspectRatio="none">
    <defs>
      <pattern id={uid+"-net"} width="16" height="16" patternUnits="userSpaceOnUse">
        <path d="M0 0H16V16" fill="none" stroke="white" strokeWidth="2" opacity=".55" />
      </pattern>
      <pattern id={uid+"-crowd"} width="61" height="24" patternUnits="userSpaceOnUse" fill="currentColor">
        <circle cx="7" cy="6" r="3" /><circle cx="37" cy="5" r="4" opacity=".45"/>
        <circle cx="22" cy="17" r="4" opacity=".6"/><circle cx="52" cy="16" r="3"/>
      </pattern>
      <pattern id={uid+"-lights"} width="14" height="14" patternUnits="userSpaceOnUse">
        <rect width="11" height="11" rx="3" fill="#fff8da"/>
      </pattern>
    </defs>
    {id === "racing" && <>
      <circle cx="425" cy="122" r="87" fill="#fff5bd"/>
      <path fill="#fff2cb" d="M20 62h206l-20 6H8zM404 88h220l-50 7H390zM109 49h50l-6 4H90z"/>
      <g className="ridge">
        <path fill="#ec804d" d="M-100 85L32 101 91 56 155 56 202 136 267 147 341 116 435 168 505 91 573 91 600 58 744 148V240H-100Z"/>
        <path fill="#b24632" d="M-100 105H73L98 164 214 190 285 161 424 188 538 141 560 105 700 104V238H-100Z"/>
        <path fill="#74312c" d="M-80 111L29 151 84 155 133 185 341 204 556 165 574 133 670 128V238H-80Z"/>
      </g>
      <path fill="#fca34e" d="M0 207H600V340H0Z"/>
      <path fill="#40373b" d="M0 227L323 201 600 229V340H0Z"/>
      <path d="M-40 300L269 207M405 215L664 302" stroke="#ffede2" strokeWidth="12" />
      <path className="curb" d="M-40 300L269 207M405 215L664 302" stroke="#f24638" strokeWidth="12" strokeDasharray="32 32"/>
      <path fill="#fff5ca" d="M0 321L197 250 14 340H0ZM411 248L618 314 604 333Z"/>
    </>}
    {(boxing || football) && <>
      <path d="M0 112Q300 202 600 112V272H0Z" fill={football?"#963933":"#391d22"}/>
      <path d="M0 122Q300 213 600 122V236H0Z" fill={paint("crowd")} color={football?"#ffdb86":"#ff8165"} opacity=".8"/>
      {[0,1].map(side=><g key={side} transform={side?"translate(600 0) scale(-1 1)":""}>
        <path className="beam" d="M42 70L202 275H411L117 50Z" fill="#fff7de" opacity=".18"/>
        <g transform="translate(45 26) rotate(12)">
          <path d="M42 31L60 110" stroke="#422b29" strokeWidth="8"/>
          <rect width="83" height="39" fill={paint("lights")}/>
        </g>
      </g>)}
      {football ? <>
        <path d="M0 228H600V340H0Z" fill="#ce6335"/>
        <path d="M0 245H600M0 280H600M0 332H600" stroke="#ffa043" strokeWidth="18"/>
        <path d="M182 236V108H550V236Z" fill={paint("net")} stroke="#fff9ed" strokeWidth="8"/>
        <path d="M0 245H600M0 331L130 245M490 245L600 332" stroke="#fff9ed" strokeWidth="4"/>
      </> : <>
        <path d="M0 241H600V340H0Z" fill="#d5987e"/>
        {[102,158,215].map(y=><path key={y} d={`M0 ${y}Q290 ${y+58} 600 ${y}`} stroke={y===158?"#fff2d8":"#ff4341"} strokeWidth="10" fill="none"/>)}
        <path d="M50 82V260M553 82V260" stroke="#221e20" strokeWidth="25" strokeLinecap="round"/>
        <path d="M0 320H600" stroke="#a92e29" strokeWidth="40"/>
      </>}
    </>}
    {id === "bowling" && <>
      <path d="M0 75H600M0 116H600" stroke="#f95f47" strokeWidth="28"/>
      <path d="M0 96H600" stroke="#ffda79" strokeWidth="10"/>
      <path fill="#ffcb7a" d="M0 198H600V340H0Z"/>
      {[-4,-3,-2,-1,0,1,2,3,4].map(i=><path key={i} d={`M${300+i*65} 190L${300+i*162} 352`} stroke={i%2?"#c87c4b":"#6b3129"} strokeWidth={i%2?3:18}/>)}
      {[0,1,2,3,4].map(i=><g key={i} transform={`translate(${390+i*40} ${i%2?218:207})`}>
        <g className="pin" style={{animationDelay:i*.04+"s"}}>
          <path fill="#fff8ed" d="M-11 0Q-21 -18 -9 -39C1 -56 -19 -73 0 -76C19 -73 -1 -56 9 -39Q21 -18 11 0Z"/>
          <path d="M-7 -52H7" stroke="#f04c40" strokeWidth="9"/>
        </g>
      </g>)}
    </>}
    {id === "dodgeball" && <>
      <path stroke="#fff1c1" strokeWidth="9" d="M0 58H600M0 77H600"/>
      <path fill="#9b382f" d="M0 158H600V232H0Z"/>
      <path fill={paint("crowd")} color="#ffcb77" d="M0 168H600V216H0Z"/>
      <path fill="#ed7740" d="M0 220H600V340H0Z"/>
      <path d="M0 274H600M214 220L39 340M386 220L561 340" stroke="#ffdf98" strokeWidth="7"/>
      <ellipse cx="300" cy="274" rx="177" ry="43" stroke="#ffdf98" strokeWidth="6" fill="none"/>
    </>}
  </svg>;
}

export function Scene({ game, player }: { game: Game; player?: string }) {
  const racing = game.id === "racing";
  const lead = player ?? game.athlete ?? "bolt";
  const rival = game.id === "boxing" ? "boxing" : game.id === "football" ? "onyx" : game.id === "dodgeball" ? "dash" : null;
  return <div className={`game-scene ${game.id}`} aria-hidden="true">
    <Scenery id={game.id}/>
    {rival && rival !== lead && <Image unoptimized className="opponent" src={`/players/${rival}.webp`} alt="" width={300} height={300}/>}
    <Image unoptimized loading={racing ? "eager" : "lazy"} key={lead} className="lead" src={`/${racing ? "karts" : "players"}/${lead}.webp`} alt="" width={360} height={360}/>
    {game.id === "dodgeball" && <span className="flying-ball"/>}
  </div>;
}
