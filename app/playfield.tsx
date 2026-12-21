"use client";

import { useEffect, useRef } from "react";

// Crop the original tile so lifted controls keep their exact angles and spacing.
const controls = [
  [31, 40, 34], [165, 88, 20], [248, 36, 24], [91, 169, 24], [210, 197, 20],
];

function lift(symbol: HTMLElement, delay: number, duration: number) {
  return symbol.animate([
    { transform: "none", filter: "none", opacity: .42, offset: 0 },
    {
      transform: "translateY(-7px) scale(1.32)",
      filter: "drop-shadow(0 2px 0 #bd8c4c) drop-shadow(0 5px 3px #7c452e55)",
      opacity: .95,
      offset: .12,
    },
    { transform: "none", filter: "none", opacity: .42, offset: .27 },
    { transform: "none", filter: "none", opacity: .42, offset: 1 },
  ],
  { duration, delay, iterations: Infinity, easing: "ease-in-out" });
}

export function Playfield() {
  const field = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const host = field.current!;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const phone = matchMedia("(max-width: 760px), (max-height: 539px) and (pointer: coarse)");
    function fill() {
      if (phone.matches || !host.clientWidth || !host.clientHeight) {
        host.replaceChildren();
        return;
      }
      const group = document.createDocumentFragment();
      for (let y = 0; y < innerHeight; y += 240) {
        for (let x = 0; x < innerWidth; x += 280) {
          for (const [cx, cy, size] of controls) {
            const symbol = document.createElement("i");
            symbol.className = "control";
            const left = cx - size / 2;
            const top = cy - size / 2;
            Object.assign(symbol.style, {
              left: `${x + left}px`, top: `${y + top}px`,
              width: `${size}px`, height: `${size}px`,
              backgroundPosition: `-${left}px -${top}px`,
            });
            group.append(symbol);
            if (!reduced.matches && Math.random() < .48) {
              lift(symbol, -Math.random() * 10000, 8000 + Math.random() * 6500);
            }
          }
        }
      }
      host.replaceChildren(group);
    }
    const observer = new ResizeObserver(fill);
    observer.observe(host);
    phone.addEventListener("change", fill);
    reduced.addEventListener("change", fill);
    return () => {
      observer.disconnect();
      phone.removeEventListener("change", fill);
      reduced.removeEventListener("change", fill);
      host.replaceChildren();
    };
  }, []);
  return <div className="playfield" aria-hidden="true"><div ref={field} className="symbols" /></div>;
}
