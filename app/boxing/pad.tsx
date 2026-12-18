import { useEffect, useRef } from "react";
import { actions, keys, type Action } from "./combat";

export function Pad({ send }: { send: (a: Action | null) => void }) {
  const held = useRef(new Map<string, Action>());
  function change(id: string, a?: Action) {
    if (a) held.current.set(id, a);
    else held.current.delete(id);
    send(Array.from(held.current.values()).at(-1) ?? null);
  }
  useEffect(() => {
    const map = held.current;
    function key(e: KeyboardEvent) {
      if (e.repeat || e.metaKey || e.altKey || e.ctrlKey) return;
      const k = e.key.toLowerCase(),
        index = keys.indexOf(k);
      if (index < 0) return;
      if (e.type === "keydown") map.set(k, actions[index]);
      else map.delete(k);
      send(Array.from(map.values()).at(-1) ?? null);
    }
    function release() {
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
  }, [send]);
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
    </div>
  );
}
