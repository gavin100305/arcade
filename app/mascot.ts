import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

export function followPage(page: HTMLElement) {
  const find = (selector: string) => page.querySelector<HTMLElement>(selector)!;
  const mascot = find(".guide");
  const header = find("header .dock");
  const room = find(".lobby .dock");
  const player = find(".player-1 .dock");
  const race = find(".race-dock");
  const game = find(".game-dock");
  const how = find(".how-dock");
  const footer = find("footer .dock");

  function measure() {
    const top = (element: HTMLElement) => element.getBoundingClientRect().top + scrollY;
    const story = find(".story");
    const games = find(".games");
    const limit = ScrollTrigger.maxScroll(window);
    const storyLength = Math.max(0, story.offsetHeight - find(".hero").offsetHeight);
    const galleryEnd = top(games) + games.offsetHeight - find(".showcase").offsetHeight;
    const instructions = Math.min(top(how) - innerHeight * .32, limit - innerHeight * .17);

    // The first stops follow the same time scale as the scrubbed hero.
    const chapter = (time: number, target: HTMLElement) => ({ at: storyLength * time / 3.42, target });
    return [
      { at: 0, target: header },
      ...(storyLength ? [
        chapter(.34, header), chapter(.84, room), chapter(1.09, room),
        chapter(1.83, player), chapter(2.13, player), chapter(2.81, race),
        chapter(3.42, race),
      ] : []),
      { at: top(games) - innerHeight * .18, target: game },
      { at: Math.max(top(games), galleryEnd), target: game },
      { at: instructions, target: how },
      { at: limit - innerHeight * .12, target: how },
      { at: limit, target: footer },
    ].filter(stop => stop.at >= 0 && stop.at <= limit).sort((a,b) => a.at - b.at);
  }

  let stops = measure();
  function draw() {
    const y = Math.max(0, scrollY);
    const next = stops.findIndex(stop => stop.at >= y);
    const b = stops[next] ?? stops[stops.length - 1];
    const a = next > 0 ? stops[next - 1] : b;
    const t = (y - a.at) / (b.at - a.at || 1);
    const progress = t * t * (3 - 2 * t);
    const from = a.target.getBoundingClientRect();
    const to = b.target.getBoundingClientRect();
    const mix = (start: number, end: number) => start + (end - start) * progress;
    const flight = a.target === b.target ? 0 : Math.sin(progress * Math.PI);
    const width = mix(from.width, to.width) + flight * Math.min(28, innerWidth * .038);
    gsap.set(mascot, {
      x: mix(from.left + from.width / 2, to.left + to.width / 2),
      y: mix(from.top + from.height / 2, to.top + to.height / 2) - flight * 38,
      xPercent: -50, yPercent: -50, rotation: flight * (to.left > from.left ? 12 : -12),
      fontSize: width / 1.32, "--flight": flight,
    });
  }

  // Read the labels after GSAP has placed them for the current scroll position.
  let frame = 0;
  function schedule() {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(draw);
  }
  const trigger = ScrollTrigger.create({
    start: 0, end: "max", onUpdate: schedule,
    onRefresh() { stops = measure(); schedule(); },
  });
  draw();
  page.classList.add("travelling");
  return () => {
    trigger.kill();
    cancelAnimationFrame(frame);
    page.classList.remove("travelling");
  };
}
