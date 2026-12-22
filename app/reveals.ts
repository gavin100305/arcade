// Observe the actual elements, including those inside the sticky gallery.
// Only animate on first contact. Backtracking and restored scroll positions
// should never leave an invisible control waiting for a scroll threshold.
export function revealSections(page: HTMLElement) {
  const animations = new Set<Animation>();
  const observer = new IntersectionObserver(entries => {
    for (const { target, isIntersecting, boundingClientRect } of entries) {
      if (!isIntersecting) continue;
      observer.unobserve(target);
      if (boundingClientRect.top < innerHeight * .25 || target.matches(":focus-within")) continue;
      const delay = target.matches("li, .miniatures span")
        ? Array.from(target.parentElement!.children).indexOf(target) * 55 : 0;
      const animation = target.animate([
        { opacity: 0, translate: "0 24px" },
        { opacity: 1, translate: "0 0" },
      ], { duration: 470, easing: "cubic-bezier(.2,.8,.25,1)", delay, fill: "backwards" });
      animations.add(animation);
      animation.onfinish = () => animations.delete(animation);
    }
  });

  const elements = page.querySelectorAll(
    "[data-reveal], .deck, .arrows, .instructions li, .practice, .closing .wrap, .miniatures span, .footer-links",
  );
  elements.forEach(element => observer.observe(element));
  return () => {
    observer.disconnect();
    animations.forEach(animation => animation.cancel());
  };
}
