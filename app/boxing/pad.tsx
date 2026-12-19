import { still, type Direction } from "./footwork";
import { useEffect, useRef } from "react";
import { actions, keys, type Action } from "./combat";

export function Pad({
  send,
  move,
}: {
  move: (d: Direction) => void;
  send: (a: Action | null) => void;
}) {
  const stick = useRef<HTMLDivElement>(null);
  const pointer = useRef<number | null>(null);
  function drag(e: React.PointerEvent<HTMLDivElement>) {
    if (pointer.current !== e.pointerId) return;
    const el = e.currentTarget,
      r = el.getBoundingClientRect();
    const dx = e.clientX - r.left - r.width / 2,
      dz = e.clientY - r.top - r.height / 2;
    const rotated =
      !!el.closest(".boxing-controller") &&
      matchMedia("(orientation:portrait)").matches;
    const x = rotated ? dz : dx,
      z = rotated ? -dx : dz;
    const distance = Math.hypot(x, z),
      m = Math.max(distance, r.width * 0.36);
    el.style.setProperty("--x", (x / m) * 65 + "%");
    el.style.setProperty("--z", (z / m) * 65 + "%");
    move(distance < r.width * 0.095 ? still : { x: x / m, z: z / m });
  }
  const held = useRef(new Map<string, Action>());
  function change(id: string, a?: Action) {
    if (a) held.current.set(id, a);
    else held.current.delete(id);
    send(Array.from(held.current.values()).at(-1) ?? null);
  }
  useEffect(() => {
    const map = held.current;
    const arrows = new Set<string>();
    const base = stick.current;
    function centre() {
      pointer.current = null;
      base?.style.removeProperty("--x");
      base?.style.removeProperty("--z");
      move(still);
    }
    function key(e: KeyboardEvent) {
      if (e.repeat || e.metaKey || e.altKey || e.ctrlKey) return;
      const k = e.key.toLowerCase(),
        index = keys.indexOf(k);
      if (["arrowleft", "arrowright", "arrowup", "arrowdown"].includes(k)) {
        e.preventDefault();
        if (e.type === "keydown") arrows.add(k);
        else arrows.delete(k);
        const x =
            Number(arrows.has("arrowright")) - Number(arrows.has("arrowleft")),
          z = Number(arrows.has("arrowdown")) - Number(arrows.has("arrowup"));
        base?.style.setProperty("--x", x * 52 + "%");
        base?.style.setProperty("--z", z * 52 + "%");
        move({ x, z });
        return;
      }
      if (index < 0) return;
      if (e.type === "keydown") map.set(k, actions[index]);
      else map.delete(k);
      send(Array.from(map.values()).at(-1) ?? null);
    }
    function release() {
      arrows.clear();
      centre();
      map.clear();
      send(null);
    }
    window.addEventListener("keydown", key);
    window.addEventListener("keyup", key);
    window.addEventListener("blur", release);
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("keyup", key);
      window.removeEventListener("blur", release);
      release();
    };
  }, [send, move]);
  return (
    <div className="boxing-pad">
      {actions.map((a, i) => (
        <button
          key={a}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            change(String(e.pointerId), a);
          }}
          onLostPointerCapture={(e) => change(String(e.pointerId))}
        >
          <kbd>{keys[i]}</kbd>
          {a}
        </button>
      ))}
      <div
        className="foot-stick"
        ref={stick}
        aria-label="Move with arrow keys or drag"
        role="group"
        onPointerDown={(e) => {
          if (pointer.current !== null) return;
          pointer.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
          drag(e);
        }}
        onPointerMove={drag}
        onLostPointerCapture={(e) => {
          if (pointer.current !== e.pointerId) return;
          pointer.current = null;
          move(still);
          e.currentTarget.style.removeProperty("--x");
          e.currentTarget.style.removeProperty("--z");
        }}
      >
        <span>✦</span>
        <small>Move</small>
      </div>
    </div>
  );
}
