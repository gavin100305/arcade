import { still, type Direction } from "./footwork";
import { Technique } from "./technique";
import { useEffect, useRef, useState, useCallback } from "react";
import { actions, keys, moves, type Action } from "./combat";

export function Pad({
  checked,
  focus,
  energy,
  send,
  move,
}: {
  checked?: string[];
  focus?: string;
  energy?: number;
  move: (d: Direction) => void;
  send: (a: Action | null, resume?: boolean) => void;
}) {
  const phone = energy !== undefined;
  const [pressed, press] = useState<Action | null>(null);
  const stick = useRef<HTMLDivElement>(null);
  const pointer = useRef<number | null>(null);
  function drag(e: React.PointerEvent<HTMLDivElement>) {
    if (pointer.current !== e.pointerId) return;
    const el = e.currentTarget,
      r = el.getBoundingClientRect();
    const dx = e.clientX - r.left - r.width / 2,
      dz = e.clientY - r.top - r.height / 2;
    const rotated = phone && matchMedia("(orientation:portrait)").matches;
    const x = rotated ? dz : dx,
      z = rotated ? -dx : dz;
    const distance = Math.hypot(x, z),
      m = Math.max(distance, r.width * 0.36);
    el.style.setProperty("--x", (x / m) * 65 + "%");
    el.style.setProperty("--z", (z / m) * 65 + "%");
    // Remap the full range after the centre dead zone for precise footwork.
    const magnitude = Math.min(
      1,
      Math.max(0, (distance / r.width - 0.065) / 0.295),
    );
    move(
      magnitude
        ? { x: (x / distance) * magnitude, z: (z / distance) * magnitude }
        : still,
    );
  }
  const held = useRef(new Map<string, Action>());
  const change = useCallback(
    (id: string, a?: Action) => {
      const previous = Array.from(held.current.keys()).at(-1);
      if (a) {
        // Only a held guard can resume when the top button is released.
        // Rolling from Jab to Cross must not manufacture a second Jab.
        for (const [key, move] of held.current) {
          if (move !== "Block") held.current.delete(key);
        }
        held.current.set(id, a);
      } else if (!held.current.delete(id)) return;
      // Lifting a second finger must not retrigger the active punch.
      if (!a && previous !== id) return;
      const active = Array.from(held.current.values()).at(-1) ?? null;
      press(active);
      send(active, !a && active === "Block");
    },
    [send],
  );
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
      change(k, e.type === "keydown" ? actions[index] : undefined);
    }
    function release() {
      arrows.clear();
      centre();
      map.clear();
      press(null);
      send(null);
    }
    document.addEventListener("visibilitychange", release);
    window.addEventListener("keydown", key);
    window.addEventListener("keyup", key);
    window.addEventListener("blur", release);
    return () => {
      document.removeEventListener("visibilitychange", release);
      window.removeEventListener("keydown", key);
      window.removeEventListener("keyup", key);
      window.removeEventListener("blur", release);
      release();
    };
  }, [change, send, move]);
  return (
    <div className="boxing-pad">
      {actions.map((a, i) => (
        <button
          key={a}
          data-action={a}
          data-train={focus === a || undefined}
          data-checked={checked?.includes(a)}
          data-low={phone && energy < moves[a][1]}
          data-pressed={pressed === a}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            change(String(e.pointerId), a);
            if (phone)
              navigator.vibrate?.(a === "Slam" || a === "Kick" ? 16 : 8);
          }}
          onLostPointerCapture={(e) => change(String(e.pointerId))}
        >
          {phone ? <Technique action={a} /> : <kbd>{keys[i]}</kbd>}
          {a}
        </button>
      ))}
      <div
        className="foot-stick"
        data-train={focus === "Move" || undefined}
        data-checked={checked?.includes("Move")}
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
        {phone &&
          [0, 1, 2, 3].map((i) => (
            <i key={i} style={{ transform: "rotate(" + i * 90 + "deg)" }} />
          ))}
        <span>{phone ? <b /> : "✦"}</span>
        <small>Move</small>
      </div>
    </div>
  );
}
