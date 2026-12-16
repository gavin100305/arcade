import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { followPage } from "./mascot";
import type { RefObject } from "react";

export function desktopMotion(
  root: RefObject<HTMLDivElement | null>,
  carousel: RefObject<ScrollTrigger | null>,
  setIndex: (index: number) => void,
  gameCount: number,
) {
  gsap.registerPlugin(ScrollTrigger);
  const motion = gsap.matchMedia();
  motion.add("(prefers-reduced-motion: no-preference)", () => {
    gsap.timeline({ defaults: { ease: "power3.out" } })
      .from(".headline", { y: 42, opacity: 0, duration: .65 })
      .from(".actor", { scale: .5, y: 80, opacity: 0, stagger: .09, duration: .72, ease: "back.out(1.6)" }, .12)
      .from(".intro, .hero-actions", { opacity: 0, y: 18, stagger: .08, duration: .45 }, .48);

    gsap.from(".instructions li", { y: 22, opacity: 0, stagger: .12, scrollTrigger: {
      trigger: ".how", start: "top 88%",
    } });
    return followPage(root.current!);
  }, root);

  motion.add("(min-height: 540px) and (prefers-reduced-motion: no-preference)", () => {
    const story = gsap.timeline({ defaults: { ease: "power2.inOut" }, scrollTrigger: {
      trigger: ".story", start: "top top", end: "bottom bottom", scrub: true,
    } });
    story.to(".opening", { yPercent: -60, opacity: 0, duration: .46 }, 0)
      .to(".actor.wave", { yPercent: 12, scale: .82, duration: .7 }, 0)
      .to(".actor.boxing", { xPercent: -4, rotation: 15, duration: .72 }, 0)
      .to(".actor.football", { xPercent: 4, rotation: -18, duration: .72 }, 0)
      .fromTo(".lobby", { opacity: 0, scale: .4 }, { opacity: 1, scale: 1, duration: .55 }, .32)
      .to(".lobby, .actor.wave", { scale: .2, opacity: 0, duration: .45 }, 1.06)
      .to(".versus", { opacity: 1, scale: 1, duration: .44 }, 1.47)
      .to(".versus, .controller", { opacity: 0, scale: .5, duration: .35 }, 2.15)
      .to(".chapter-one", { opacity: 1, y: 0, duration: .45 }, .34)
      .to(".chapter-one", { opacity: 0, y: -24, duration: .35 }, 1.12)
      .to(".chapter-two", { opacity: 1, y: 0, duration: .38 }, 1.42)
      .fromTo(".player-1", { xPercent: -160, rotation: -42 }, { xPercent: 0, rotation: -10, opacity: 1, duration: .72 }, 1.1)
      .fromTo(".player-2", { xPercent: 160, rotation: 42 }, { xPercent: 0, rotation: 10, opacity: 1, duration: .72 }, 1.2)
      .to(".chapter-two", { opacity: 0, y: -24, duration: .32 }, 2.18)
      .to(".crew", { scale: .25, opacity: 0, duration: .45 }, 2.1)
      .to(".race", { opacity: 1, scale: 1, duration: .42 }, 2.36)
      .to(".chapter-three", { opacity: 1, y: 0, duration: .38 }, 2.48)
      .to(".race", { scale: 1.08, duration: .74 }, 2.68);
    story.to(".first-line", { opacity: 0, duration: .24 }, .09)
      .to(".room-line", { opacity: 1, duration: .3 }, .34)
      .to(".room-line", { opacity: 0, duration: .28 }, 1.12)
      .to(".join-line", { opacity: 1, duration: .32 }, 1.42)
      .to(".join-line", { opacity: 0, duration: .28 }, 2.18)
      .to(".play-line", { opacity: 1, duration: .32 }, 2.48);
  }, root);

  motion.add("(min-width: 761px) and (min-height: 660px) and (prefers-reduced-motion: no-preference)", () => {
    carousel.current = ScrollTrigger.create({
      trigger: ".games", start: "top top", end: "bottom bottom",
      onUpdate: ({ progress }) => setIndex(Math.round(progress * (gameCount - 1))),
    });
    return () => { carousel.current = null; };
  }, root);
  return () => motion.revert();
}
