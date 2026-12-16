import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

export function animateLogo(root: HTMLElement) {
  const departure = root.querySelector<HTMLElement>("header .wordmark .bot-mark")!;
  const arrival = root.querySelector<HTMLElement>("footer .wordmark .bot-mark")!;
  const flyer = root.querySelector<HTMLElement>(".guide")!;
  const thrusters = flyer.querySelector(".thrusters")!;
  const story = root.querySelector<HTMLElement>(".story")!;
  const games = root.querySelector<HTMLElement>(".games")!;
  const how = root.querySelector<HTMLElement>(".how")!;
  const closing = root.querySelector<HTMLElement>(".closing")!;
  const box = (element: HTMLElement) => {
    const { left, top, width, height } = element.getBoundingClientRect();
    return { x: left + width / 2, y: top + height / 2, scale: width / flyer.offsetWidth };
  };
  const start = () => Math.max(6, Math.min(innerHeight * .42, story.offsetHeight - innerHeight * .65));
  const end = () => ScrollTrigger.maxScroll(window);
  const center = (section: HTMLElement) => section.getBoundingClientRect().top + scrollY;
  const update = () => {
    const y = scrollY;
    const active = y > start() && y < end() - 1;
    departure.style.visibility = active ? "hidden" : "";
    arrival.style.visibility = active ? "hidden" : "";
    if (!active) {
      gsap.set(flyer, { opacity: 0 });
      return;
    }

    const origin = box(departure);
    const destination = box(arrival);
    const edge = Math.min(100, innerWidth * .11);
    const cruise = innerWidth > 760 ? 1.12 : .88;
    const points = [
      { at: start(), ...origin, rotation: 0, thrust: 0 },
      { at: start() + innerHeight * .44, x: edge, y: innerHeight * .38, scale: cruise, rotation: -16, thrust: 1 },
      { at: Math.max(start() + innerHeight * .64, center(games) - innerHeight * .42), x: edge, y: innerHeight * .12, scale: cruise * 1.2, rotation: 12, thrust: 1 },
      { at: center(games) + innerHeight * .04, x: innerWidth - edge, y: innerHeight * .10, scale: cruise, rotation: 16, thrust: 1 },
      { at: Math.max(center(games) + innerHeight * .5, center(how) - innerHeight * .28), x: innerWidth - edge, y: innerHeight * .28, scale: cruise, rotation: 11, thrust: 1 },
      { at: Math.min(end() - 15, Math.max(center(how), center(closing) - innerHeight * .42)), x: innerWidth - edge, y: innerHeight * .78, scale: cruise * .92, rotation: -14, thrust: 1 },
      { at: end() - 1, ...destination, rotation: 0, thrust: 0 },
    ].sort((a, b) => a.at - b.at);
    const next = points.findIndex(point => point.at >= y);
    if (next < 1) return;
    const from = points[next - 1];
    const to = points[next];
    const progress = gsap.parseEase("sine.inOut")((y - from.at) / (to.at - from.at));
    const mix = (key: "x" | "y" | "scale" | "rotation" | "thrust") =>
      gsap.utils.interpolate(from[key], to[key], progress);
    gsap.set(flyer, { opacity: 1, x: mix("x"), y: mix("y"), scale: mix("scale"), rotation: mix("rotation") });
    gsap.set(thrusters, { opacity: mix("thrust"), scale: mix("thrust") });
  };
  const trigger = ScrollTrigger.create({ start: 0, end: "max", onUpdate: update, onRefresh: update });
  ScrollTrigger.addEventListener("scrollEnd", update);
  update();
  return () => {
    trigger.kill();
    ScrollTrigger.removeEventListener("scrollEnd", update);
    departure.style.visibility = "";
    arrival.style.visibility = "";
  };
}
