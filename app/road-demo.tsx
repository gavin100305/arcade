import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, X } from "lucide-react";
import { recordRun } from "./profile/runs";
import { drawTrack } from "./cockpit";
import "./road-demo.css";

const lanes = [1, 0, 2, 1, 2, 0, 1, 0, 2, 1];
const duration = 1200;

export function RoadDemo({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const road = useRef<HTMLCanvasElement>(null);
  const lane = useRef(1);

  const [status, setStatus] = useState<"ready" | "playing" | "crashed" | "finished">("ready");
  const [score, setScore] = useState(0);

  function steer(direction: number) {
    lane.current = Math.min(2, Math.max(0, lane.current + direction));

  }

  function start() {
    lane.current = 1;

    setScore(0);
    setStatus("playing");
  }

  useEffect(() => {
    const panel = dialog.current!;
    panel.showModal();
    drawTrack(road.current!, 0, 1);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      panel.close();
      document.body.style.overflow = overflow;
    };
  }, []);

  useEffect(() => {
    if (status !== "playing") return;
    let frame = 0;
    let round = 0;
    let elapsed = 0;
    let lastTime = performance.now();
    function tick(now: number) {
      elapsed += Math.min(60, now - lastTime);
      lastTime = now;
      const progress = elapsed / duration;
      drawTrack(road.current!, now, lane.current, lanes[round], progress);
      if (progress >= 0.695 && progress < 0.89 && lane.current === lanes[round]) {
        recordRun(round);
        setStatus("crashed");
        return;
      }
      if (progress >= 1) {
        elapsed = 0;
        round++;
        setScore(round);
        if (round === lanes.length) {
          recordRun(round);
          setStatus("finished");
          return;
        }
      }
      frame = requestAnimationFrame(tick);
    }
    function handleKey(event: KeyboardEvent) {
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault();
        if (!event.repeat) steer(event.key === "ArrowLeft" ? -1 : 1);
      }
    }
    frame = requestAnimationFrame(tick);
    window.addEventListener("keydown", handleKey);
    return () => {
      window.removeEventListener("keydown", handleKey);
      cancelAnimationFrame(frame);
    };
  }, [status]);

  return (
    <dialog className="demo" aria-labelledby="demo-title" ref={dialog} onCancel={onClose}>
      <div className="demo-head">
        <h2 id="demo-title">Lane dodge</h2>
        <button onClick={onClose} aria-label="Close demo"><X /></button>
      </div>
      <div className="demo-road">
        <canvas ref={road} width="1000" height="500" aria-hidden="true" />
        {status !== "playing" && (
          <div className="start-panel">
            <strong>{status === "ready" ? "Dodge 10 barriers" : status === "finished" ? "Clean run!" : "Crash!"}</strong>
            <span>{status === "ready" ? "Tap the arrows or use your keyboard." : `${score} of 10 cleared`}</span>
            <button className="play" onClick={start}>{status === "ready" ? "Start run" : "Try again"}</button>
          </div>
        )}
      </div>
      <div className="steer">
        <button aria-label="Steer left" disabled={status !== "playing"} onClick={() => steer(-1)}><ArrowLeft /></button>
        <output>{score} / 10</output>
        <button aria-label="Steer right" disabled={status !== "playing"} onClick={() => steer(1)}><ArrowRight /></button>
      </div>
    </dialog>
  );
}
