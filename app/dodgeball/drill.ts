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
  // The opening miss lets the first defender practise a short-handed save.
  if (i === 1 && s.tick < 130) u.aim = -1;
  u.fire = !!held && held.deadline - s.tick < 257;
  return u;
}
export function keyboard(second = false, source: Window = window) {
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
        "BracketLeft",
        "BracketRight",
      ]
    : ["KeyA", "KeyD", "KeyW", "KeyS", "Space", "KeyF", "KeyG", "KeyR", "KeyQ", "KeyE", "KeyT", "KeyZ", "KeyX"];
  const held = new Set<number>();
  let u = input();
  const pending: { index: number; down: boolean; time: number }[] = [];
  function change(e: KeyboardEvent) {
    const index = keys.indexOf(e.code);
    if (index < 0 || (e.type === "keydown" && (e.metaKey || e.ctrlKey || e.altKey))) return;
    e.preventDefault();
    if (e.repeat) return;
    pending.push({ index, down: e.type === "keydown", time: e.timeStamp });
  }
  function apply(index: number, down: boolean) {
    if (down) {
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
    pending.length = 0;
    held.clear();
    u = input();
  };
  source.addEventListener("keydown", change);
  source.addEventListener("keyup", change);
  source.addEventListener("blur", clear);
  return {
    sample(until = Infinity) {
      while (pending.length && pending[0].time <= until) {
        const event = pending.shift()!;
        apply(event.index, event.down);
      }
      const value = {
        ...u,
        x: +held.has(1) - +held.has(0),
        z: +held.has(3) - +held.has(2),
        charge: held.has(4),
        aim: +held.has(12) - +held.has(11),
      };
      u = { ...input(), style: u.style };
      return value;
    },
    dispose() {
      source.removeEventListener("keydown", change);
      source.removeEventListener("keyup", change);
      source.removeEventListener("blur", clear);
    },
  };
}
