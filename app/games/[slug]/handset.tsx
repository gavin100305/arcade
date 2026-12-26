import { useEffect, useRef, useState } from "react";
import type { Slug } from "../catalogue";
import "./handset.css";

export function Handset({ slug }: { slug: Slug }) {
  const screen = useRef<HTMLDivElement>(null);
  const [nearby, setNearby] = useState(false);
  useEffect(() => {
    const host = screen.current!;
    const panel = host.closest(".hub-live")!;
    const controls = panel.closest(".game-hub")!.querySelector(".hub-controls")!;
    const sizing = new ResizeObserver(([entry]) => {
      host.style.setProperty("--scale", String(entry.contentRect.width / 844));
    });
    sizing.observe(host);
    // Start preparing while the modes section is on screen. Release the
    // viewport again when the reader heads back up to the venues.
    const preload = new IntersectionObserver(([entry]) => setNearby(entry.isIntersecting), {
      rootMargin: "0px 0px 65% 0px",
    });
    const reveal = new IntersectionObserver(([entry]) => {
      panel.toggleAttribute("data-handset", entry.isIntersecting);
    }, { rootMargin: "0px 0px -30% 0px" });
    preload.observe(controls);
    reveal.observe(controls);
    return () => {
      sizing.disconnect();
      preload.disconnect();
      reveal.disconnect();
      panel.removeAttribute("data-handset");
    };
  }, []);
  return (
    <div className="hub-handset" aria-hidden inert>
      <div className="hub-glass" ref={screen}>
        {nearby && <iframe
          src={"/games/controller/" + slug}
          title="Phone control demonstration"
          tabIndex={-1}
          width="844"
          height="390"
        />}
      </div>
    </div>
  );
}
