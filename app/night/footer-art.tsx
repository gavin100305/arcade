import { useEffect, useRef } from "react";
import "./footer-art.css";

// Sample once per dot, independent of viewport size or frame rate.
function printPortrait(canvas: HTMLCanvasElement, portrait: HTMLImageElement) {
  const cells = 76;
  const sample = document.createElement("canvas");
  sample.width = sample.height = cells;
  const source = sample.getContext("2d");
  const ctx = canvas.getContext("2d");
  if (!source || !ctx) return;
  source.imageSmoothingQuality = "high";
  source.drawImage(portrait, 0, 0, cells, cells);
  const pixels = source.getImageData(0, 0, cells, cells).data;
  const step = canvas.width / cells;
  for (let i = 0; i < pixels.length; i += 4) {
    const alpha = pixels[i + 3] / 255;
    if (alpha < .1) continue;
    const r = pixels[i], g = pixels[i + 1], b = pixels[i + 2];
    const brightness = (.3 * r + .6 * g + .1 * b) / 255;
    const x = (i / 4 % cells + .5) * step;
    const y = (Math.floor(i / 4 / cells) + .5) * step;
    ctx.fillStyle = `rgb(${r} ${g} ${b})`;
    ctx.beginPath();
    ctx.arc(x, y, step * (.38 + brightness * .115) * alpha, 0, 2 * Math.PI);
    ctx.fill();
  }
}

export function FooterArt() {
  const art = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = art.current!;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      for (const canvas of node.querySelectorAll("canvas")) {
        const portrait = new Image();
        portrait.onload = () => {
          if (canvas.isConnected) printPortrait(canvas, portrait);
        };
        portrait.src = "/avatars/" + canvas.dataset.portrait + ".webp";
      }
    }, { rootMargin: "300px" });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return <div className="footer-art" data-reveal ref={art} aria-hidden="true"
    onPointerMove={event => {
      if (event.pointerType === "touch") return;
      const bounds = event.currentTarget.getBoundingClientRect();
      event.currentTarget.style.setProperty("--spot", `${event.clientX - bounds.left}px ${event.clientY - bounds.top}px`);
    }}>
    <canvas width={760} height={760} data-portrait="wave-happy" />
    <span data-label="Arcade">Arcade</span>
    <canvas width={760} height={760} data-portrait="inferno-focused" />
  </div>;
}
