import gsap from "gsap";

// Coordinates in each 768px square frame of the original athlete render.
const poses = {
  boxing: { left: 137, top: 132, width: 418, height: 459, x: 520, y: 220, size: 97 },
  football: { left: 155, top: 129, width: 421, height: 487, x: 363, y: 376, size: 136 },
};

export function themeShot(page: HTMLElement, light: boolean, impact: () => void, finish: () => void) {
  const id = light ? "football" : "boxing";
  const pose = poses[id];
  const actor = page.querySelector<HTMLElement>(`.actor.${id} > div`)!;
  const button = page.querySelector<HTMLButtonElement>(".theme-button")!;
  const target = button.getBoundingClientRect();
  const crew = page.querySelector<HTMLElement>(".crew")!;
  const timeline = gsap.timeline({ onComplete: finish });
  const canShoot = Number(getComputedStyle(crew).opacity) > .9 && actor.getBoundingClientRect().bottom > 0;

  if (canShoot) {
    const ratio = Math.min(actor.clientWidth / pose.width, actor.clientHeight / pose.height);
    const side = ratio * 768;
    const sprite = actor.querySelector<HTMLElement>(".gesture")!;
    const prop = page.querySelector<HTMLElement>(`.shot.${id}`)!;
    const offsetX = (actor.clientWidth - pose.width * ratio) / 2 - pose.left * ratio;
    const offsetY = (actor.clientHeight - pose.height * ratio) / 2 - pose.top * ratio;
    gsap.set(sprite, { width: side, height: side, left: offsetX, top: offsetY });
    actor.classList.add("performing");
    const frame = { index: 0 };
    function display() {
      const n = Math.round(frame.index);
      sprite.style.backgroundPosition = `${-(n % 4) * side}px ${-Math.floor(n / 4) * side}px`;
    }
    display();
    // Measure the release point after the hero's CSS rotation and scroll transforms.
    const origin = sprite.querySelector("i")!;
    gsap.set(origin, { left: pose.x * ratio, top: pose.y * ratio });
    const start = origin.getBoundingClientRect();
    const dx = target.left + target.width / 2 - start.left;
    const dy = target.top + target.height / 2 - start.top;
    const size = pose.size * ratio;
    gsap.set(prop, {
      width: size, height: size, left: start.left, top: start.top,
      x: 0, y: 0, rotation: light ? 0 : 55, scale: 1, opacity: 0,
    });
    timeline.to(frame, { index: 3, duration: .13, onUpdate: display })
      .to(frame, { index: 11, duration: .16, ease: "power2.in", onUpdate: display })
      .set(prop, { opacity: 1 })
      .to(prop, { x: dx, rotation: light ? 350 : 70, duration: .32, ease: "none" }, .29)
      .to(prop, { y: dy, scale: target.width / size, duration: .32, ease: "power1.out" }, .29)
      .to(prop, { x: 0, y: 0, scale: 1, rotation: light ? 0 : 55, duration: .21, ease: "power2.in" }, .61)
      .set(prop, { opacity: 0 }, .82)
      .set(frame, { index: 10, onUpdate: display }, .82)
      .to(frame, { index: 0, duration: .21, ease: "power1.out", onUpdate: display }, .82);
  }

  const hit = canShoot ? .61 : 0;
  timeline.call(impact, [], hit)
    .fromTo(button, { scale: .7 }, { scale: 1, duration: .36, ease: "elastic.out(1,.45)" }, hit)
    .fromTo(".theme-button .ray", { scale: .3, y: 0, opacity: 1 },
      { scale: 1, y: -22, opacity: 0, duration: .33, ease: "power2.out" }, hit);

  return () => {
    timeline.kill();
    actor.classList.remove("performing");
    page.querySelectorAll<HTMLElement>(".shot").forEach(item => item.removeAttribute("style"));
    button.style.removeProperty("transform");
    page.querySelectorAll<HTMLElement>(".ray").forEach(item => item.removeAttribute("style"));
  };
}
