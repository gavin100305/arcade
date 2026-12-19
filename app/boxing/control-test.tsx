import { Check, X } from "lucide-react";
import { useCallback, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { actions, type Action } from "./combat";
import type { Direction } from "./footwork";
import { Pad } from "./pad";
import "./boxing.css";
import "./controller.css";

export function ControlTest({
  close,
  index,
}: {
  close: () => void;
  index: number;
}) {
  const [checked, set] = useState<string[]>([]);
  const [last, label] = useState("Move the stick");
  const moving = useRef(false);
  const record = useCallback((key: string) => {
    set((current) => (current.includes(key) ? current : [...current, key]));
    label(key);
  }, []);
  const press = useCallback(
    (key: Action | null) => {
      if (key) record(key);
    },
    [record],
  );
  const move = useCallback(
    ({ x, z }: Direction) => {
      const active = Math.hypot(x, z) > 0.15;
      if (active && !moving.current) record("Move");
      moving.current = active;
    },
    [record],
  );
  const count = actions.length + 1;
  return createPortal(
    <div className="fight-night boxing-controller pad-test" data-side={index}>
      <header>
        <div>
          <small>Control test</small>
          <b>
            {checked.length} / {count} checked
          </b>
        </div>
        <div role="status">
          {checked.length === count ? (
            <>
              <Check /> All set
            </>
          ) : (
            last
          )}
        </div>
        <button onClick={close}>
          <X /> Done
        </button>
      </header>
      <Pad move={move} send={press} energy={100} checked={checked} />
    </div>,
    document.body,
  );
}
