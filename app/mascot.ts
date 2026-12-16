import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

export function followPage(page: HTMLElement) {
  const mascot = page.querySelector<HTMLElement>(".guide")!;
  const header = page.querySelector<HTMLElement>("header .dock")!;
  const footer = page.querySelector<HTMLElement>("footer .dock")!;
  const games = page.querySelector<HTMLElement>(".games")!;
  const size = () => Math.min(94, Math.max(44, innerWidth * .067));

  // Both wordmarks reserve space for the same fixed, moving face.
  function measure() {
    const start = header.getBoundingClientRect();
    const finish = footer.getBoundingClientRect();
    const limit = ScrollTrigger.maxScroll(window);
    const width = innerWidth;
    const height = innerHeight;
    const gallery = games.getBoundingClientRect().top + scrollY;
    const left = Math.max(size() * .64, width * .052);
    const right = width - left;
    const bottom = height - finish.height / 2 - (document.documentElement.scrollHeight - finish.bottom - scrollY);
    const dock = { x: finish.left + finish.width / 2, y: bottom, width: finish.width, angle: 0, wings: 0 };
    const launch = { x: start.left + start.width / 2, y: header.closest("header")!.clientHeight / 2, width: start.width, angle: 0, wings: 0 };
    const small = width <= 760;
    const flight = { width: size(), wings: 1 };
    const points = [
      { at: 0, ...launch },
      { at: Math.min(gallery * .12, height * .38), ...launch },
      { at: gallery * .33, ...flight, x: left, y: height * (small ? .17 : .38), angle: -12 },
      { at: gallery * .72, ...flight, x: left, y: height * (small ? .24 : .69), angle: 14 },
      { at: gallery, ...flight, x: left, y: height * .18, angle: -14 },
      { at: gallery + games.offsetHeight * .45, ...flight, x: left, y: height * .82, angle: 10 },
      { at: gallery + games.offsetHeight * .75, ...flight, x: right, y: height * .94, angle: 18 },
      { at: limit - Math.min(height * .45, (limit - gallery) * .2), ...flight, x: right, y: height * .81, angle: -8 },
      { at: limit, ...dock },
    ].filter(point => point.at <= limit).sort((a,b) => a.at - b.at);

    return () => {
      const position = gsap.utils.clamp(0, limit, scrollY);
      const index = points.findIndex(point => point.at >= position);
      const a = points[Math.max(index - 1, 0)];
      const b = points[index];
      const t = (position - a.at) / (b.at - a.at || 1);
      const value = gsap.utils.interpolate(a, b, t * t * (3 - 2 * t));
      gsap.set(mascot, {
        x: value.x, y: value.y, xPercent: -50, yPercent: -50, rotation: value.angle,
        fontSize: value.width / 1.32, "--flight": value.wings,
      });
    };
  }

  let draw = measure();
  draw();
  page.classList.add("travelling");
  const trigger = ScrollTrigger.create({
    start: 0, end: "max",
    onRefresh() { draw = measure(); draw(); },
    onUpdate() { draw(); },
  });
  return () => {
    trigger.kill();
    page.classList.remove("travelling");
  };
}
