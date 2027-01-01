import { useEffect, useRef } from "react";

// Landing points on the cap, crossbars and ascender of the Anybody wordmark.
// Fractions of each letter's box keep the jumps aligned when type scales.
const ledges = [
  [.52, .08], [.57, .17], [.52, .17], [.53, .17], [.82, -.03], [.53, .17],
];
const home = 2;

// Two short bursts frame the opening hop. The divided paths let the outer
// streaks keep travelling after the smaller sparks have faded.
function Firework({ side }: { side: "left" | "right" }) {
  return (
    <svg className={`park-firework ${side}`} aria-hidden viewBox="-50 -50 100 100" fill="none" strokeLinecap="round">
      <path pathLength="240" d="M0 0v-40M0 0l34.64 -20M0 0l34.64 20M0 0v40M0 0l-34.64 20M0 0l-34.64 -20" />
      <path pathLength="240" d="M0 0h-28M0 0l14 -24.25M0 0l14 24.25M0 0h28M0 0l-14 24.25M0 0l-14 -24.25" />
    </svg>
  );
}

export function FooterLogo() {
  const logo = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const button = logo.current!;
    const letters = Array.from(button.querySelectorAll<HTMLElement>(".footer-letter"));
    const bot = button.querySelector<HTMLElement>(".footer-guide")!;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let current = home, target = home;
    let flight: Animation | undefined;
    let landing: Animation | undefined;
    let recoil: Animation | undefined;
    let timer: number | undefined;
    let visible = false;

    const sparks = button.querySelectorAll(".park-firework path");
    function celebrate(delay: number) {
      if (!visible || reduced.matches) return;
      sparks.forEach((path, i) => {
        if (path.getAnimations().length) return;
        path.animate([
          { strokeDashoffset: "15", opacity: 0 },
          { strokeDashoffset: "7", opacity: 1, offset: .14 },
          { strokeDashoffset: "-18", opacity: 1, offset: .48 },
          { strokeDashoffset: "-39", opacity: 0 },
        ], { delay: delay + i * 105, duration: 1100, easing: "ease-out" });
      });
    }

    function point(index: number) {
      const letter = letters[index];
      const [x, y] = ledges[index];
      return { x: letter.offsetLeft + letter.offsetWidth * x, y: letter.offsetTop + letter.offsetHeight * y };
    }

    function park(index: number) {
      const { x, y } = point(index);
      bot.style.transform = `translate(${x}px,${y}px)`;
      current = index;
    }

    function idle() {
      clearTimeout(timer);
      if (!visible || reduced.matches || button.matches(":hover, :focus-visible")) return;
      timer = window.setTimeout(() => hop(current === home ? home + 1 : home), 4100);
    }

    function hop(index: number) {
      clearTimeout(timer);
      target = index;
      // Finish the current arc before following a fast pointer to its latest stop.
      if (flight || recoil) return;
      if (reduced.matches || !visible) {
        park(index);
        return;
      }
      const from = point(current), to = point(index);
      const dx = to.x - from.x;
      const rise = button.clientHeight * .14 + Math.abs(dx) * .09;
      const duration = 420 + 260 * Math.abs(dx) / button.clientWidth;
      const frames = Array.from({ length: 25 }, (_, i) => {
        const t = i / 24, arc = 4 * t * (1 - t);
        const x = from.x + dx * t;
        const y = from.y + (to.y - from.y) * t - arc * (rise + Math.abs(to.y - from.y) * .55);
        const tilt = Math.sign(dx) * 17 * Math.sin(2 * Math.PI * t);
        return { transform: `translate(${x}px,${y}px) rotate(${tilt}deg)` };
      });
      flight = bot.animate(frames, { duration });
      bot.dataset.flying = "true";
      flight.onfinish = () => {
        flight = undefined;
        delete bot.dataset.flying;
        park(index);
        const press = letters[index].offsetHeight * .045;
        const dip = [{ translate: "0 0" }, { translate: `0 ${press}px`, offset: .29 }, { translate: "0 0" }];
        landing = letters[index].animate(dip, { duration: 180, easing: "ease-out" });
        recoil = bot.animate(dip, { duration: 180, easing: "ease-out" });
        recoil.onfinish = () => {
          recoil = undefined;
          if (target !== current) hop(target);
          else idle();
        };
      };
    }

    function settle() {
      sparks.forEach(path => path.getAnimations().forEach(animation => animation.cancel()));
      flight?.cancel();
      flight = undefined;
      landing?.cancel();
      recoil?.cancel();
      recoil = undefined;
      delete bot.dataset.flying;
      park(target);
      idle();
    }

    function nearest(x: number) {
      const local = x - button.getBoundingClientRect().left;
      const index = letters.findIndex(letter => local < letter.offsetLeft + letter.offsetWidth);
      return index < 0 ? letters.length - 1 : index;
    }

    const events = new AbortController();
    const options = { signal: events.signal };
    button.addEventListener("pointerenter", () => clearTimeout(timer), options);
    button.addEventListener("pointermove", event => {
      if (event.pointerType === "touch" || reduced.matches) return;
      const index = nearest(event.clientX);
      if (index !== target) hop(index);
    }, options);
    button.addEventListener("click", event => {
      celebrate(0);
      hop(event.detail ? nearest(event.clientX) : (target + 1) % letters.length);
    }, options);
    button.addEventListener("pointerleave", idle, options);
    button.addEventListener("focus", () => clearTimeout(timer), options);
    button.addEventListener("blur", idle, options);
    reduced.addEventListener("change", settle, options);
    const resize = new ResizeObserver(settle);
    resize.observe(button);
    const view = new IntersectionObserver(entries => {
      const entry = entries[entries.length - 1];
      visible = entry.intersectionRatio >= .55;
      if (visible && !reduced.matches) {
        park(0);
        hop(home);
        celebrate(350);
      } else settle();
    }, { threshold: .55 });
    view.observe(button);
    return () => {
      events.abort();
      resize.disconnect();
      view.disconnect();
      clearTimeout(timer);
      flight?.cancel();
      landing?.cancel();
      recoil?.cancel();
    };
  }, []);

  return (
    <button className="footer-title" ref={logo} type="button" aria-label="Move the Arcade mascot">
      {Array.from("Arcade", letter => <span className="footer-letter" aria-hidden key={letter}>{letter}</span>)}
      <span className="footer-stop" aria-hidden>.</span>
      <Firework side="left" />
      <Firework side="right" />
      <span className="footer-guide" aria-hidden>
        <span className="bot-mark"><i /></span>
        <span className="fins" />
        <span className="antenna" />
      </span>
    </button>
  );
}
