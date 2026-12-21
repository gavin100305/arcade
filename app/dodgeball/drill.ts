import { carrying, distance, input, side, type Rally } from "./rally";
export function drill(s: Rally, i: number) {
  const p = s.players[i],
    u = input();
  const held = carrying(s, i);
  const loose = s.balls
    .filter((b) => b.owner < 0 && b.from < 0 && b.x * side(i) > -0.32)
    .sort((a, b) => distance(a, p) - distance(b, p))[0];
  const goal = held || !loose ? { x: side(i) * 3, z: i % 2 ? 2 : -2 } : loose;
  u.x = goal.x - p.x;
  u.z = goal.z - p.z;
  u.fire = !!held && held.deadline - s.tick < 257;
  return u;
}
export function keyboard(second = false) {
  const keys = second
    ? [
        "ArrowLeft",
        "ArrowRight",
        "ArrowUp",
        "ArrowDown",
        "Slash",
        "Period",
        "Comma",
        "KeyM",
        "Semicolon",
        "Quote",
        "KeyL",
      ]
    : ["KeyA", "KeyD", "KeyW", "KeyS", "Space", "KeyF", "KeyG", "KeyR", "KeyQ", "KeyE", "KeyT"];
  const held = new Set<number>();
  let u = input();
  function change(e: KeyboardEvent) {
    const index = keys.indexOf(e.code);
    if (index < 0 || e.metaKey || e.ctrlKey || e.altKey) return;
    e.preventDefault();
    if (e.repeat) return;
    if (e.type === "keydown") {
      held.add(index);
      if (index === 5) u.catch = true;
      if (index === 6) u.defend = true;
      if (index === 7) {
        held.delete(4);
        u.cancel = true;
      }
      if (index === 8) u.pass = true;
      if (index === 9) u.target = -2;
      if (index === 10) u.style = (u.style + 1) % 4;
    } else if (held.delete(index) && index === 4) u.fire = true;
  }
  const clear = () => {
    held.clear();
    u = input();
  };
  window.addEventListener("keydown", change);
  window.addEventListener("keyup", change);
  window.addEventListener("blur", clear);
  return {
    sample() {
      const value = {
        ...u,
        x: +held.has(1) - +held.has(0),
        z: +held.has(3) - +held.has(2),
        charge: held.has(4),
      };
      u = { ...input(), style: u.style };
      return value;
    },
    dispose() {
      window.removeEventListener("keydown", change);
      window.removeEventListener("keyup", change);
      window.removeEventListener("blur", clear);
    },
  };
}
