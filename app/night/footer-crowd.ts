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
        y: y - size * (.09 + random() * .13) - depth * .08 * (x / width * 2 - 1) ** 2,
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
  let visible = false;
  let bleachers: CanvasGradient;
  let fans: ReturnType<typeof arrange> = [];

  function draw(time: number) {
    frame = 0;
    if (!visible || document.hidden) return;
    if (!reduced.matches) {
      frame = requestAnimationFrame(draw);
      if (time - last < 1000 / 32) return;
      elapsed += Math.min(time - last, 60) / 1000;
      last = time;
    }
    const t = reduced.matches ? 0 : elapsed;
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = bleachers;
    ctx.fillRect(0, 0, width, height);
    for (const fan of fans) {
      if (!fan.image.naturalWidth) continue;
      const { size, phase, x, y, near } = fan;
      const wave = Math.max(0, Math.sin(2.3 * t - x / width * 6.28 - near * .6)) ** 6;
      const jump = .14 * wave + .043 * Math.sin(t * 4.5 + phase);
      ctx.save();
      ctx.translate(x, y + (.5 - jump) * size);
      ctx.rotate(.11 * Math.sin(phase + 2.7 * t));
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
    const horizon = title.offsetTop + title.offsetHeight * .8;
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
    visible = entry.isIntersecting;
    request();
  });
  view.observe(canvas);
  const events = new AbortController();
  const options = { signal: events.signal };
  reduced.addEventListener("change", request, options);
  document.addEventListener("visibilitychange", request, options);
  portraits.forEach(image => image.addEventListener("load", request, options));
  return () => {
    size.disconnect();
    view.disconnect();
    events.abort();
    cancelAnimationFrame(frame);
  };
}
