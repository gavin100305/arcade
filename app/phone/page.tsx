import { ScanLine } from "lucide-react";
import { Crew } from "../crew";
import { Playfield } from "../playfield";
import "../landing.css";
import "./phone.css";

export default function PhoneLanding() {
  return <main className="landing phone-home">
    <Playfield />
    <section className="hero">
      <header className="navigation wrap"><span className="wordmark"><span className="bot-mark" aria-hidden><i /></span>Arcade</span></header>
      <div className="story-title"><div className="opening"><h1 className="headline"><span>Game</span> <span>night</span><span>.</span></h1></div></div>
      <div className="scene" aria-hidden><Crew /></div>
      <div className="story-foot">
        <p className="intro">This phone is your controller. Scan the QR or enter the code on the laptop.</p>
        <div className="hero-actions"><a className="play" href="/join"><ScanLine aria-hidden />Join room</a></div>
      </div>
    </section>
  </main>;
}
