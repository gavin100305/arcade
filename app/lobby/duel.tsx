import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { drawTrack } from "../cockpit";
import "./duel.css";

const keys = new Map([["KeyA", [0,-1]], ["KeyD", [0,1]], ["ArrowLeft", [1,-1]], ["ArrowRight", [1,1]]]);

export function Duel({ close }: { close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [attempt, setAttempt] = useState(0);
  const [message, setMessage] = useState("3");
  const [scores, setScores] = useState([0,0]);
  const [done, setDone] = useState(false);
  useEffect(() => {
    const panel = dialog.current!;
    panel.showModal();
    return () => panel.close();
  }, []);
  useEffect(() => {
    const screens = Array.from(dialog.current!.querySelectorAll("canvas"));
    const lanes = [1,1], points = [0,0], out = [false,false];
    const obstacles = Array.from({ length: 10 }, () => Math.floor(Math.random()*3));
    let last = performance.now(), elapsed = -3000, round = 0, frame = 0;
    function steer(event: KeyboardEvent) {
      const key = keys.get(event.code);
      if (!key || event.ctrlKey || event.metaKey || event.altKey) return;
      event.preventDefault();
      const [player, delta] = key;
      if (!event.repeat && !out[player] && elapsed >= 0) lanes[player] = Math.max(0, Math.min(2, lanes[player]+delta));
    }
    function draw(now: number) {
      elapsed += Math.min(60, now-last);
      last = now;
      const progress = Math.max(0,elapsed/1200);
      const barrier = obstacles[round];
      setMessage(elapsed < 0 ? String(Math.ceil(-elapsed/1000)) : "");
      screens.forEach((screen,i) => {
        if (out[i]) return;
        drawTrack(screen, now, lanes[i], barrier, progress);
        if (progress >= .695 && progress < .89 && lanes[i] === barrier) {
          out[i] = true;
          const ctx = screen.getContext("2d")!;
          ctx.fillStyle = "#1a1111aa";
          ctx.fillRect(0,0,screen.width,screen.height);
          ctx.fillStyle = "#fff";
          ctx.textAlign = "center";
          ctx.font = "bold 64px sans-serif";
          ctx.fillText("Crash!",500,265);
        }
      });
      if (progress >= 1) {
        elapsed = 0;
        round++;
        points.forEach((_,i) => { if (!out[i]) points[i]++; });
        setScores([...points]);
      }
      if (round === obstacles.length || out.every(Boolean)) {
        setDone(true);
        setMessage(points[0] === points[1] ? "Tie game!" : `Player ${points[0] > points[1] ? 1 : 2} wins!`);
        window.removeEventListener("keydown", steer);
        return;
      }
      frame = requestAnimationFrame(draw);
    }
    window.addEventListener("keydown", steer);
    frame = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(frame); window.removeEventListener("keydown", steer); };
  }, [attempt]);

  return <dialog className="duel" ref={dialog} aria-label="Two-player lane dodge" onCancel={close}>
    <button aria-label="Exit race" onClick={close}><X/></button>
    <h2>Lane dodge</h2>
    <p>Steer around ten barriers. Most cleared wins.</p>
    <div className="duel-tracks">
      {["A / D", "← / →"].map((binding,i) => <section key={binding}>
        <h3>Player {i+1}<kbd>{binding}</kbd><span>{scores[i]} / 10</span></h3>
        <canvas width={1000} height={500}/>
      </section>)}
    </div>
    <strong role="status">{message}</strong>
    {done && <button className="play" onClick={() => {
      setAttempt(a=>a+1); setDone(false); setScores([0,0]); setMessage("3");
    }}>Race again</button>}
  </dialog>;
}
