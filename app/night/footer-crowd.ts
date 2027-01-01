import { confetti, flag } from "./celebration";

// The avatar portraits have transparent shoulders. Stagger the rows so each
// row conceals the crop of the one behind it, including at the top of a jump.
const roster = [
  "wave", "rumble", "orbit", "tank", "cherry", "king",
  "mitts", "vinyl", "bolt", "lucky", "flare", "inferno",
];

function portrait(name: string, index: number) {
  const image = new Image();
  image.decoding = "async";
  image.src = `/avatars/${name}-${index % 3 === 0 ? "calm" : "happy"}.webp`;
  return image;
}

function arrange(width: number, height: number, horizon: number, portraits: HTMLImageElement[]) {
  const depth = height - horizon;
  const rows = width < 680 ? 6 : 5;
  const fans = [];
  // Deterministic seating keeps the crowd in place across theme changes.
  let seed = 17;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let row = 0; row < rows; row++) {
    const near = row / (rows - 1);
    const size = depth * (.19 + .33 * near) * 5 / rows;
    const spacing = size * .75;
    const y = horizon + depth * (.36 * near + .35 * near * near);
    let previous = -1;
    for (let i = -1; i < width / spacing + 1; i++) {
      let index = Math.floor(random() * portraits.length);
      if (index === previous) index = (index + 1) % portraits.length;
      previous = index;
      const x = (i + .47 * (row % 2) + .12 * random()) * spacing;
      fans.push({
        image: portraits[index], x, size, near,
        y: y - size * (.09 + random() * .13) - Math.min(depth * .08, width * .025) * (x / width * 2 - 1) ** 2,
        phase: random() * Math.PI * 2,
      });
    }
  }
  return fans;
}

export function create(canvas: HTMLCanvasElement) {
  const context = canvas.getContext("2d");
  if (!context) return () => {};
  const ctx = context;
  const footer = canvas.parentElement!;
  const title = footer.querySelector<HTMLElement>(".footer-title")!;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const portraits = roster.map(portrait);
  let width = 0, height = 0, frame = 0, elapsed = 0, last = 0;
  let horizon = 0;
  let visible = false;
  let pointer = -1, hover = 0, over = false;
  let cheer = { time: -10, at: 0 };
  let letters: Animation[] = [];
  let bleachers: CanvasGradient;
  let fans: ReturnType<typeof arrange> = [];

  function celebrate(at: number) {
    if (reduced.matches) return;
    cheer = { time: elapsed, at };
    letters.forEach(letter => letter.cancel());
    letters = Array.from(title.children, (letter, i) => letter.animate([
      { transform: "none" },
      { transform: "scale(1.04,.93)", offset: .14 },
      { transform: `translateY(-10%) rotate(${i % 2 ? 3 : -3}deg)`, offset: .47 },
      { transform: "scale(1.025,.965)", offset: .8 },
      { transform: "none" },
    ], { delay: Math.abs((i + .5) / title.childElementCount - at) * 520, duration: 540, easing: "ease-in-out" }));
  }

  function draw(time: number) {
    frame = 0;
    if (!visible || !width || !height || document.hidden) return;
    if (!reduced.matches) {
      frame = requestAnimationFrame(draw);
      if (time - last < 1000 / 32) return;
      elapsed += Math.min(time - last, 60) / 1000;
      last = time;
    }
    const t = reduced.matches ? 0 : elapsed;
    hover += (Number(over) - hover) * .3;
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = bleachers;
    ctx.fillRect(0, 0, width, height);
    confetti(ctx, width, horizon, t);
    if (width >= 720) {
      const unit = Math.min(126, width * .075);
      flag(ctx, width * .059, horizon + unit * .26, unit, t);
      ctx.save();
      ctx.translate(width, 0);
      ctx.scale(-1, 1);
      flag(ctx, width * .057, horizon + unit * .31, unit, t + 1.56);
      ctx.restore();
    }
    for (const fan of fans) {
      if (!fan.image.naturalWidth) continue;
      const { size, phase, x, y, near } = fan;
      const wave = Math.max(0, Math.sin(2.3 * t - x / width * 6.28 - near * .6)) ** 6;
      const distance = x / width - pointer;
      const lean = reduced.matches || pointer < 0 ? 0 : hover * Math.exp(-65 * distance ** 2);
      const age = t - cheer.time - .52 * Math.abs(x / width - cheer.at) - near * .13;
      const bounce = !reduced.matches && age > 0 && age < .42 ? Math.sin(age * Math.PI / .42) : 0;
      const jump = (.14 * wave + .043 * Math.sin(t * 4.5 + phase) + .12 * lean + .24 * bounce)
        * (.55 + .45 * near);
      ctx.save();
      ctx.translate(x, y + (.5 - jump) * size);
      ctx.rotate(.11 * Math.sin(phase + 2.7 * t) - 2.7 * distance * lean);
      ctx.drawImage(fan.image, -size / 2, -size / 2, size, size);
      ctx.restore();
    }
  }
  function request() {
    if (!frame && visible && !document.hidden) frame = requestAnimationFrame(draw);
  }
  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    if (!width || !height) return;
    const scale = Math.min(devicePixelRatio, 2, 2560 / width);
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    horizon = title.offsetTop + title.offsetHeight * .8 + (width <= 680 ? 14 : 0);
    bleachers = ctx.createLinearGradient(0, horizon, 0, height);
    bleachers.addColorStop(0, "#23181600");
    bleachers.addColorStop(.16, "#372625");
    bleachers.addColorStop(1, "#0e0d0c");
    fans = arrange(width, height, horizon, portraits);
    request();
  }

  const size = new ResizeObserver(resize);
  size.observe(canvas);
  const view = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) over = false;
    visible = entry.isIntersecting;
    request();
  });
  view.observe(canvas);
  const entrance = new IntersectionObserver(([entry]) => {
    if (entry.intersectionRatio >= .45) celebrate(.06);
  }, { threshold: .45 });
  entrance.observe(title);
  const events = new AbortController();
  const options = { signal: events.signal };
  footer.addEventListener("pointermove", event => {
    if (event.pointerType === "touch") return;
    pointer = event.clientX / width;
    over = true;
  }, options);
  footer.addEventListener("pointerleave", () => { over = false; }, options);
  footer.addEventListener("pointerdown", event => celebrate(event.clientX / width), options);
  footer.addEventListener("focusin", event => {
    if (!(event.target instanceof HTMLElement) || !event.target.matches(":focus-visible")) return;
    const box = event.target.getBoundingClientRect();
    celebrate((box.left + box.width / 2) / width);
  }, options);
  reduced.addEventListener("change", () => {
    letters.forEach(letter => letter.cancel());
    request();
  }, options);
  document.addEventListener("visibilitychange", request, options);
  portraits.forEach(image => image.addEventListener("load", request, options));
  return () => {
    size.disconnect();
    view.disconnect();
    entrance.disconnect();
    events.abort();
    letters.forEach(letter => letter.cancel());
    cancelAnimationFrame(frame);
  };
}
