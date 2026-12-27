import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { useStage } from "./use-stage";
import "./finish.css";

const load = () => import("./encore");

export function Finish({ phone }: { phone: boolean }) {
  const canvas = useStage(load);
  const router = useRouter();
  const timer = useRef<number | null>(null);
  const href = phone ? "/join" : "/lobby";
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  return <section className="night-finish wrap" onPointerMove={e => {
    canvas.current?.setAttribute("data-look", String(2 * e.clientX / innerWidth - 1));
  }}>
    <div className="night-machine">
      <h2 data-reveal>Who’s <em>in?</em></h2>
      <div className="night-actions">
        <Link className="play" href={href}
          onNavigate={event => {
            if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
            event.preventDefault();
            if (!canvas.current || timer.current) return;
            canvas.current.setAttribute("data-go", "1");
            canvas.current.parentElement!.classList.add("night-go");
            timer.current = window.setTimeout(() => router.push(href), 570);
          }}>{phone ? "Join a room" : "Host a room"} <ArrowRight aria-hidden /></Link>
        {!phone && <Link href="/lobby?join=1" className="night-invite">Join a room</Link>}
      </div>
    </div>
    <div className="night-signature">
      <a href="#home" aria-label="Arcade · Back to top">Arcade</a>
      <canvas ref={canvas} aria-hidden data-look="0" />
    </div>
  </section>;
}
