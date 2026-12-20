import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, RotateCcw } from "lucide-react";
import { controls, type Key } from "../../couch/steering";
import { pad, type Pad } from "../../couch/shared";

const directions = { left: <ChevronLeft />, right: <ChevronRight /> };
const pedals = { brake: "Brake", gas: "Gas", drift: "Drift" };

export function SoloControls({ input }: { input: Pad }) {
  const held = useRef(new Map<number, Key>());
  const [pressed, setPressed] = useState<Key[]>([]);
  useEffect(() => {
    const pointers = held.current;
    function release() {
      if (!pointers.size) return;
      pointers.clear();
      Object.assign(input, pad());
      setPressed([]);
    }
    window.addEventListener("blur", release);
    return () => {
      window.removeEventListener("blur", release);
      if (pointers.size) Object.assign(input, pad());
    };
  }, [input]);

  function change(pointer: number, action?: Key) {
    if (held.current.get(pointer) === action) return;
    if (action) held.current.set(pointer, action);
    else held.current.delete(pointer);
    const keys = Array.from(held.current.values());
    setPressed(keys);
    Object.assign(input, controls(keys, null, false), { recover: input.recover });
  }

  function cluster(buttons: typeof directions | typeof pedals) {
    return (
      <div>
        {Object.entries(buttons).map(([key, label]) => (
          <button
            key={key}
            aria-label={key}
            data-action={key}
            aria-pressed={pressed.includes(key as Key)}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              change(e.pointerId, key as Key);
            }}
            onPointerMove={(e) => {
              if (!held.current.has(e.pointerId)) return;
              const over = document
                .elementFromPoint(e.clientX, e.clientY)
                ?.closest<HTMLElement>("[data-action]");
              const action = over?.dataset.action;
              if (action && Object.hasOwn(buttons, action)) change(e.pointerId, action as Key);
            }}
            onPointerUp={(e) => change(e.pointerId)}
            onPointerCancel={(e) => change(e.pointerId)}
            onLostPointerCapture={(e) => change(e.pointerId)}
          >
            {label}
          </button>
        ))}
      </div>
    );
  }

  return (
    <div className="solo-touch" role="group" aria-label="Driving controls">
      {cluster(directions)}
      <button aria-label="Recover kart" onClick={() => Object.assign(input, { recover: true })}>
        <RotateCcw size={20} />
      </button>
      {cluster(pedals)}
    </div>
  );
}
