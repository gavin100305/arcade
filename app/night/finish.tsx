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
  return <section className="night-finish" onPointerMove={e => {
    canvas.current?.setAttribute("data-look", String(2 * e.clientX / innerWidth - 1));
  }}>
    <h2 data-reveal>One more game<em>?</em></h2>
    <div className="night-machine">
      <canvas ref={canvas} aria-hidden data-look="0" />
      <Link href={href} aria-label={phone ? "Join room" : "Start a room"}
        onNavigate={event => {
          if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
          event.preventDefault();
          if (!canvas.current || timer.current) return;
          canvas.current.setAttribute("data-go", "1");
          canvas.current.parentElement!.classList.add("night-go");
          timer.current = window.setTimeout(() => router.push(href), 570);
        }}>{phone ? "JOIN" : "START"}</Link>
    </div>
    <p>{phone ? "Have your phone code ready." : "Open a room and pick the first game."}</p>
  </section>;
}
