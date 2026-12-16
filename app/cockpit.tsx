import { useEffect, useRef } from "react";

const ink = "#211f21", yellow = "#ffda36", red = "#ff5146", ivory = "#fff6df";

// The playable demo uses the cockpit. Landing previews follow the kart.
type Chase = { kart: HTMLImageElement; turn: number };
export function drawTrack(canvas: HTMLCanvasElement, time: number, lane: number, obstacle?: number, progress = 0, chase?: Chase) {
  const ctx = canvas.getContext("2d")!;
  const w = canvas.width, h = canvas.height;
  const rect = (color: string, x: number, y: number, width: number, height: number, radius = 0) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, radius);
    ctx.fill();
  };
  function shape(color: string, ...points: number[]) {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
    ctx.fill();
  }
  const sky = ctx.createLinearGradient(0, 0, 0, 205);
  sky.addColorStop(0, "#ff926d");
  sky.addColorStop(1, "#ffe8b2");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  rect("#fff1be", 550, 43, 124, 124, 62);
  for (let i = 0; i < 2; i++) {
    for (let j = -1; j < 9; j++) {
      const x = j * 150 - 32 * i + Math.sin(time * .0004) * 18;
      const top = 98 + i * 45 + Math.sin(j * 5) * 48;
      shape(i ? "#b95e42" : "#e78858", x - 90, 205, x, top, x + 70, top, x + 170, 205);
      shape(i ? "#9d503b" : "#cc6746", x + 40, top, x + 70, top, x + 170, 205, x + 77, 205);
    }
  }
  rect("#efad64", 0, 185, w, h - 185);
  const shift = (lane - 1) * 284 * (chase ? .4 : 1);
  const x = (offset: number, d: number) => 500 + (offset - shift) * d;
  const y = (d: number) => 185 + d * 230;
  function strip(color: string, a: number, b: number, near = 1.6, far = 0) {
    shape(color, x(a,far),y(far),x(b,far),y(far),x(b,near),y(near),x(a,near),y(near));
  }
  strip("#494348", -435, 435);
  for (const side of [-1, 1]) {
    strip(ivory, side * 425, side * 463);
    for (let i = 0; i < 14; i++) {
      const t = (i + (time / 250) % 1) / 11;
      const depth = t * t;
      strip(red, side * 425, side * 463, depth, Math.max(0, depth - .092 * t));
      strip(ivory, side * 139, side * 145, depth, Math.max(0, depth - .1 * t));
      const post = x(side * 510, depth);
      rect(ink, post, y(depth) - 125 * depth, 12 * depth, 125 * depth);
      rect(yellow, post - 26 * depth, y(depth) - 130 * depth, 64 * depth, 58 * depth);
      shape(ink, post - side * 16 * depth, y(depth) - 101 * depth, post + side * 22 * depth, y(depth) - 122 * depth, post + side * 22 * depth, y(depth) - 80 * depth);
    }
  }
  if (chase) {
    const { kart, turn } = chase;
    if (!kart.naturalWidth) return;
    const depth = 1.21;
    const center = x((lane - 1) * 284, depth);
    const width = 235;
    const height = width * kart.naturalHeight / kart.naturalWidth;
    ctx.save();
    ctx.translate(center, y(depth));
    const shadow = ctx.createRadialGradient(0, 0, 10, 0, 0, 143);
    shadow.addColorStop(0, "#110b0ae6");
    shadow.addColorStop(.67, "#110b0a9c");
    shadow.addColorStop(1, "#110b0a00");
    ctx.save();
    ctx.scale(1, .22);
    ctx.fillStyle = shadow;
    ctx.fillRect(-145, -145, 290, 290);
    ctx.restore();
    ctx.rotate(turn * .08);
    ctx.drawImage(kart, -width / 2, -height + Math.sin(time / 58) * 1.4, width, height);
    ctx.restore();
    return;
  }
  if (obstacle !== undefined) {
    const d = .12 + progress ** 2 * 1.54;
    ctx.save();
    ctx.translate(x((obstacle - 1) * 284, d), y(d));
    ctx.scale(d, d);
    rect(ink, -117, -82, 234, 82, 7);
    rect(red, -115, -80, 230, 62, 5);
    for (let i = -110; i < 90; i += 52) shape(ivory, i,-21,i+24,-21,i+50,-77,i+26,-77);
    ctx.restore();
  } else {
    for (const side of [1, -1]) {
      ctx.save();
      const base = 285 + Math.sin(time / 540 + side) * 26;
      ctx.translate(x(side * 284, (base - 185) / 230), base);
      ctx.scale(side === 1 ? .85 : 1.04, side === 1 ? .85 : 1.04);
      rect(ink, -72, -29, 144, 38, 12);
      rect(side === 1 ? ivory : red, -67, -53, 134, 49, 8);
      rect(ink, -43, -73, 86, 30, 12);
      rect(ink, -76, -58, 152, 9);
      for (const dir of [-1, 1]) rect(yellow, dir * 46 - 13, -37, 26, 10, 4);
      ctx.restore();
    }
  }
  shape(yellow, 0,405,225,364,775,364,1000,405,1000,500,0,500);
  shape(ink, 0,475,250,396,750,396,1000,475,1000,500,0,500);
  ctx.save();
  ctx.translate(500, 535);
  ctx.rotate((lane - 1) * .28);
  ctx.strokeStyle = "#111013";
  ctx.lineWidth = 38;
  ctx.beginPath();
  ctx.arc(0, 0, 176, 0, Math.PI * 2);
  ctx.stroke();
  rect(yellow, -11,-196,22,40,4);
  rect("#393438", -165,-73,330,52,20);
  rect(ink,-79,-113,158,100,18);
  for (let i = 0; i < 7; i++) rect(i < 5 ? yellow : red,-61 + i * 18,-99,13,9,3);
  ctx.fillStyle = ivory;
  ctx.font = "bold 36px monospace";
  ctx.textAlign = "center";
  ctx.fillText(String(112 + Math.round(Math.sin(time / 420) * 8)),0,-49);
  for (const side of [-1,1]) rect(yellow, side * 162 - 36,-111,72,100,29);
  ctx.restore();
}

export function KartPreview({ story = false, lane = 1 }: { story?: boolean, lane?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const position = useRef(lane);
  useEffect(() => {
    const canvas = ref.current!;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const phone = matchMedia("(max-width: 760px), (max-height: 539px) and (pointer: coarse)");
    const kart = new Image();
    let frame = 0;
    let visible = false;
    let previous = 0;
    function paint(now: number) {
      // Keep steering responsive while limiting the cost of the decorative preview.
      if (phone.matches && !reduced.matches && now - previous < 32) {
        frame = requestAnimationFrame(paint);
        return;
      }
      const time = reduced.matches ? 0 : now;
      const target = story ? 1 + Math.sin(time / 1100) * .86 : lane;
      const dt = previous ? Math.min(now - previous, 60) : 16;
      previous = now;
      position.current += (target - position.current) * (reduced.matches ? 1 : 1 - Math.exp(-dt / 115));
      const turn = Math.max(-1, Math.min(1, target - position.current));
      drawTrack(canvas, time, position.current, undefined, 0, { kart, turn });
      if (!reduced.matches) frame = requestAnimationFrame(paint);
    }
    function sync() {
      cancelAnimationFrame(frame);
      if (visible && kart.naturalWidth && (!story || window.scrollY > window.innerHeight * 1.55)) {
        frame = requestAnimationFrame(paint);
      }
    }
    kart.onload = sync;
    kart.src = "/karts/bolt-rear.webp";
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    function syncStory() {
      window.removeEventListener("scroll", sync);
      if (!phone.matches) window.addEventListener("scroll", sync, { passive: true });
      sync();
    }
    if (story) {
      syncStory();
      phone.addEventListener("change", syncStory);
    }
    reduced.addEventListener("change", sync);
    observer.observe(canvas);
    return () => {
      kart.onload = null;
      phone.removeEventListener("change", syncStory);
      observer.disconnect();
      window.removeEventListener("scroll", sync);
      reduced.removeEventListener("change", sync);
      cancelAnimationFrame(frame);
    };
  }, [story, lane]);
  return <canvas width="1000" height="500" ref={ref} aria-hidden="true" />;
}
