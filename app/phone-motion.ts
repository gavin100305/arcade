// The mobile page flows normally. Measure in page coordinates only when the
// layout changes, so Safari's collapsing toolbar can't offset the wordmark.
export function followPhone(page: HTMLElement) {
  const guide = page.querySelector<HTMLElement>(".guide")!;
  const docks = Array.from(page.querySelectorAll<HTMLElement>(
    "header .dock, .phone-games .dock, .how-dock, footer .dock",
  ));
  function measure() {
    const origin = page.getBoundingClientRect();
    return docks.map(dock => {
      const box = dock.getBoundingClientRect();
      return {
        x: box.left - origin.left + box.width / 2,
        y: box.top - origin.top + box.height / 2,
        width: box.width,
      };
    });
  }
  let stops = measure();
  let height = window.innerHeight;
  let limit = page.offsetHeight - height;
  let frame = 0;
  function draw() {
    frame = 0;
    const scroll = Math.max(0, scrollY);
    // Pause at each heading, then tuck into the left gutter during flight.
    let x = stops[0].x, y = stops[0].y, width = stops[0].width, flight = 0;
    for (let i = 1; i < stops.length; i++) {
      const from = stops[i - 1], to = stops[i];
      const end = Math.min(limit, to.y - height * .4);
      const start = Math.max(24, Math.min(end - 140, from.y - height * .12));
      if (scroll <= start) break;
      const t = Math.min(1, (scroll - start) / Math.max(1, end - start));
      const blend = t * t * (3 - 2 * t);
      flight = Math.sin(Math.PI * t);
      const tuck = Math.min(1, flight * 2.5);
      x = (from.x + (to.x - from.x) * blend) * (1 - tuck) + 13 * tuck;
      y = from.y + (to.y - from.y) * blend;
      width = (from.width + (to.width - from.width) * blend) * (1 - tuck) + 16 * tuck;
    }
    guide.style.transform = `translate3d(${x}px,${y}px,0) translate(-50%,-50%) scale(${width / 33}) rotate(${flight * -12}deg)`;
    guide.style.setProperty("--flight", String(flight));
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(draw);
  }
  function refresh() {
    stops = measure();
    height = window.innerHeight;
    limit = page.offsetHeight - height;
    schedule();
  }
  const observer = new ResizeObserver(refresh);
  for (const element of [page, ...docks]) observer.observe(element);
  window.addEventListener("resize", refresh);
  window.addEventListener("scroll", schedule, { passive: true });
  page.classList.add("travelling");
  draw();
  return () => {
    observer.disconnect();
    window.removeEventListener("scroll", schedule);
    window.removeEventListener("resize", refresh);
    cancelAnimationFrame(frame);
    page.classList.remove("travelling");
    guide.removeAttribute("style");
  };
}
