import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { ArrowDown, ArrowUpRight, ChevronLeft, ChevronRight, Flag, Pause, Play, QrCode, Trophy } from "lucide-react";
import { games, playable, type Slug } from "./catalogue";
import { Portrait, useGuest } from "../profile/profile";
import { type Avatar } from "../profile/guest";
import { restore } from "../lobby/session";
import { visits } from "./history";
import "./spotlight.css";

const shows = {
  racing: ["Car", "Racing", "Sunburst Keys", "Drift through coastal bends and steal the lead on the final straight.", "bolt"],
  boxing: ["Box", "ing", "Fight night", "Read the feint, slip a punch and land the knockout before the bell.", "king"],
  football: ["Penalty", "Shootout", "Aurora Park", "Curl it into the corner. Then put on the gloves and defend your lead.", "volley"],
  dodgeball: ["Dodge", "ball", "Two vs two", "Time a catch to bring your teammate back. Clear the other side to win.", "ember"],
} as const;
const slugs = Object.keys(shows) as Slug[];
const game = (slug:Slug) => games.find(g => g.id === slug)!;
const hasRoom = () => !!restore();
function subscribe(fn:()=>void) {
  window.addEventListener("pageshow",fn);
  return () => window.removeEventListener("pageshow",fn);
}

function Venue({ slug, player }: { slug:Slug; player:Avatar }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const abort = new AbortController();
    const { signal } = abort;
    const state = { player, view:0, aerial:false, paused:false };
    const fallback = () => { abort.abort(); canvas.removeAttribute("data-ready"); };
    canvas.addEventListener("webglcontextlost",fallback,{signal});
    const timer = setTimeout(() => {
      if (!canvas.getContext("webgl2",{antialias:true,alpha:false})) return;
      import("./[slug]/theatre").then(({mount}) => mount(canvas,slug,"keys",()=>state,signal)).catch(fallback);
    },120);
    return () => {
      clearTimeout(timer);
      abort.abort();
      // The next sport owns a different canvas. Release this one's GPU
      // context promptly, even if its scene was still being imported.
      if (!canvas.isConnected && canvas.hasAttribute("data-ready")) {
        canvas.getContext("webgl2")?.getExtension("WEBGL_lose_context")?.loseContext();
      }
    };
  },[slug,player]);
  return <div className="spot-venue" style={{backgroundImage:"url(/previews/"+slug+".jpg)"}}>
    <canvas ref={ref} aria-hidden="true"/>
  </div>;
}

export function Spotlight() {
  const guest = useGuest();
  const active = useSyncExternalStore(subscribe,hasRoom,()=>false);
  const [slug,select] = useState<Slug>("racing");
  const [switched,markSwitched] = useState(false);
  const section = useRef<HTMLElement>(null);
  const [paused, setPaused] = useState(false);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    let onScreen = false;
    const sync = () => setVisible(onScreen && !document.hidden);
    const observer = new IntersectionObserver(([entry]) => {
      onScreen = entry.intersectionRatio >= .4;
      sync();
    }, {threshold:.4});
    observer.observe(section.current!);
    document.addEventListener("visibilitychange",sync);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange",sync);
    };
  },[]);
  function set(next:Slug) {
    markSwitched(true);
    select(next);
  }
  const [recent,update] = useState<ReturnType<typeof visits>>([]);
  const start = useRef<React.Touch | null>(null);
  useEffect(() => {
    const sync = () => update(visits());
    sync();
    window.addEventListener("pageshow",sync);
    return () => window.removeEventListener("pageshow",sync);
  },[]);
  const [first,second,place,copy,bot] = shows[slug];
  const player = guest?.favourites[playable[slug]] ?? bot;
  const step = (n:number) => set(slugs[(slugs.indexOf(slug)+n+slugs.length)%slugs.length]);
  const solo = slug === "racing" ? "/track/solo?kart=" : slug === "boxing" ? "/boxing/solo?fighter=" :
    slug === "football" ? "/penalties/solo?bot=" : "/dodgeball/solo?bot=";
  return <>
    <section ref={section} className="spotlight" aria-label="Featured games" aria-roledescription="carousel"
      data-rotating={visible && !paused} data-sport={slug} data-switched={switched || undefined}
      onTouchStart={e=>{start.current=e.touches.length===1 ? e.touches[0] : null;}}
      onTouchCancel={()=>{start.current=null;}}
      onTouchEnd={e=>{
        const from=start.current;
        start.current=null;
        if (!from) return;
        const dx=e.changedTouches[0].clientX-from.clientX;
        const dy=e.changedTouches[0].clientY-from.clientY;
        if(Math.abs(dx)>Math.max(70,Math.abs(dy)*1.5)) step(dx<0?1:-1);
      }}>
      <div className="spot-stage">
        <div className="spot-shell" aria-hidden="true">
          <div className="case-top"><i/>ARCADE · 01<b/></div>
        </div>
        <div className="spot-screen"><Venue key={slug+player} slug={slug} player={player}/></div>
      </div>
      <div className="spot-copy" key={slug} aria-live={paused ? "polite" : "off"}>
        <div className="spot-place"><Flag size={17} fill="currentColor"/>{place}</div>
        <h2 aria-label={game(slug).title}><span>{first}</span><em>{second}</em></h2>
        <p>{copy}</p>
        <div className="spot-actions">
          <Link className="play" href={solo+player} prefetch={false}><Play fill="currentColor"/>Play solo</Link>
          <Link href={active?"/lobby":"/lobby?game="+playable[slug]+"&bot="+player} prefetch={false}><QrCode/>{active?"Return to room":"Host room"}</Link>
        </div>
        <Link className="spot-guide" href={"/games/"+slug}>Explore {game(slug).title} <ArrowUpRight size={18}/></Link>
      </div>
      <div className="spot-switch" role="group" aria-label="Featured game">
        <button aria-label="Previous game" onClick={()=>step(-1)}><ChevronLeft/></button>
        {slugs.map(id=><button key={id} aria-pressed={id===slug} aria-label={game(id).title} onClick={()=>set(id)}>
          <Portrait eager id={guest?.favourites[playable[id]] ?? shows[id][4]} face={id===slug?"Happy":"Focused"}/>
          {id===slug && <svg aria-hidden="true" className="spot-clock" viewBox="0 0 48 48">
            <circle cx="24" cy="24" r="22" pathLength="1"
              onAnimationEnd={event=>{
                if (event.animationName==="next-sport" && !paused && visible) step(1);
              }}/>
          </svg>}
        </button>)}
        <button aria-label="Next game" onClick={()=>step(1)}><ChevronRight/></button>
        <button className="spot-autoplay" aria-label={paused ? "Resume game rotation" : "Pause game rotation"}
          onClick={()=>setPaused(value=>!value)}>
          {paused ? <Play size={16} fill="currentColor"/> : <Pause size={16} fill="currentColor"/>}
        </button>
      </div>
    </section>
    <div className="spot-foot">
      <a href="#cartridges"><ArrowDown size={17}/> Browse all games</a>
      {recent.length>0 && <div className="spot-recent">Recently played {recent.map(({slug:id,count})=>
        <Link key={id} href={"/games/"+id} title={count+" starts on this device"}>{game(id).title}</Link>)}</div>}
    </div>
  </>;
}

export function Championship() {
  return <section className="cup-tease" data-reveal>
    <Trophy aria-hidden/><div><small>Coming soon</small><h2>Arcade Championship</h2></div>
    <p>One room. Multiple games. One champion.</p>
  </section>;
}
