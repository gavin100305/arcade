import { useEffect, useRef } from "react";

// Crop the original tile so lifted controls keep their exact angles and spacing.
const controls = [
  [31, 40, 34], [165, 88, 20], [248, 36, 24], [91, 169, 24], [210, 197, 20],
];

function lift(symbol: HTMLElement, delay: number, duration: number, repeat: boolean) {
  return symbol.animate([
    { transform: "none", filter: "none", opacity: .42, offset: 0 },
    {
      transform: "translateY(-7px) scale(1.32)",
      filter: repeat
        ? "drop-shadow(0 2px 0 #bd8c4c) drop-shadow(0 5px 3px #7c452e55)"
        : "brightness(1.2) saturate(3) drop-shadow(0 3px 0 #ff7755) drop-shadow(0 7px 4px #ffba4855)",
      opacity: .95,
      offset: repeat ? .12 : .4,
    },
    { transform: "none", filter: "none", opacity: .42, offset: repeat ? .27 : 1 },
    ...(repeat ? [{ transform: "none", filter: "none", opacity: .42, offset: 1 }] : []),
  ],
  { duration, delay, iterations: repeat ? Infinity : 1, easing: "ease-in-out" });
}

export function ripple(field: HTMLElement) {
  for (const symbol of field.querySelectorAll<HTMLElement>(".control")) {
    const { left, top } = symbol.getBoundingClientRect();
    const distance = Math.hypot(innerWidth - left, top) / Math.hypot(innerWidth, innerHeight);
    lift(symbol, distance * 470, 530, false);
  }
}

export function Playfield() {
  const field = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const host = field.current!;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    function fill() {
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
              lift(symbol, -Math.random() * 10000, 8000 + Math.random() * 6500, true);
            }
          }
        }
      }
      host.replaceChildren(group);
    }
    const observer = new ResizeObserver(fill);
    observer.observe(host);
    reduced.addEventListener("change", fill);
    return () => {
      observer.disconnect();
      reduced.removeEventListener("change", fill);
      host.replaceChildren();
    };
  }, []);
  return <div className="playfield" aria-hidden="true"><div ref={field} className="symbols" /></div>;
}
