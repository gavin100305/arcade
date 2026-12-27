import { ArrowLeft, ArrowRight, Wifi } from "lucide-react";
import { useRef, useState } from "react";
import { useChapter } from "./chapter";
import { Switch } from "./switch";
import "./pocket.css";

const pads = [
  { name: "Racing", player: "bolt", hint: "Tap Gas, then steer through the bend.", buttons: ["Left", "Right", "Brake", "Gas"] },
  { name: "Penalties", player: "volley", hint: "Swipe at the goal or tap a corner to aim.", buttons: [] },
];

function Sample({ index }: { index: number }) {
  const pad = pads[index];
  const [speed, setSpeed] = useState(0);
  const [turn, setTurn] = useState(0);
  const [shot, setShot] = useState({ x: 50, y: 50, n: 0 });
  const face = useRef<HTMLDivElement>(null);
  function press(key: string) {
    if (key === "Gas" || key === "Brake") setSpeed(v => Math.max(0, Math.min(220, v + (key === "Gas" ? 32 : -45))));
    else setTurn(key === "Left" ? -1 : 1);
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      face.current?.animate([{ scale: .85, rotate: turn * 12 + "deg" }, { scale: 1, rotate: "0deg" }], { duration: 250 });
    }
  }
  return <div className="sample-screen" data-game={index}>
    <div className="sample-name"><i style={{ backgroundImage: `url(/avatars/${pad.player}-happy.webp)` }} />{pad.name}<Wifi /></div>
    {index === 1 ? <button className="sample-net" aria-label="Aim at the goal"
      onPointerDown={e => e.currentTarget.setPointerCapture(e.pointerId)}
      onPointerUp={e => {
        const box = e.currentTarget.getBoundingClientRect();
        const clamp = (v: number) => Math.max(4, Math.min(96, v * 100));
        setShot({ x: clamp((e.clientX - box.left) / box.width), y: clamp((e.clientY - box.top) / box.height), n: shot.n + 1 });
      }}
      onClick={e => { if (!e.detail) setShot({ x: shot.x > 50 ? 12 : 88, y: 17, n: shot.n + 1 }); }}>
      <i key={shot.n} style={{ left: shot.x + "%", top: shot.y + "%" }} />
    </button> : <>
      <div className="sample-readout" ref={face} style={{ rotate: turn * 12 + "deg" }}>
        <strong>{speed}</strong><span>km/h</span>
      </div>
      <div className="sample-keys">
        {pad.buttons.map(key => <button key={key} aria-label={key} onClick={() => press(key)}>
          {key === "Left" ? <ArrowLeft /> : key === "Right" ? <ArrowRight /> : key}
        </button>)}
      </div>
    </>}
  </div>;
}

export function Pocket({ phone }: { phone: boolean }) {
  const { ref, index, select } = useChapter(pads.length);
  return <section id="how" className="night-beat pocket" ref={ref} aria-label="How to play">
    <div className="night-frame wrap">
      <div data-reveal>
        <h2>Your phone’s<br />second <em>life.</em></h2>
        <p>{phone ? "Scan your player QR or enter the phone code to join. Your controls change with each game." :
          "Open a room on your laptop. Each friend scans their own QR code and gets a controller built for the game."}</p>
        <Switch label="Try a controller" items={["Tap to drive", "Swipe to shoot"]} index={index} select={select} />
      </div>
      <div className="pocket-demo">
        <div className="sample-body"><Sample key={index} index={index} /></div>
        <p key={index}>{pads[index].hint}</p>
      </div>
    </div>
  </section>;
}
