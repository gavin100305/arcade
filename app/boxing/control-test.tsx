import { X } from "lucide-react";
import { useCallback, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Coach, useTraining } from "../training/coach";
import { useScreenAwake } from "../use-screen-awake";
import type { Action } from "./combat";
import type { Direction } from "./footwork";
import { Pad } from "./pad";
import "./boxing.css";
import "./controller.css";

export function ControlTest({ close, index, bot }: { close: () => void; index: number; bot: string }) {
  useScreenAwake();
  const lesson = useTraining("Boxing");
  const { record } = lesson;
  const [last, label] = useState("Try any punch");
  const guard = useRef<number | undefined>(undefined);
  // Pad releases its held actions on blur, cancellation and unmount.
  const press = useCallback(
    (key: Action | null) => {
      clearTimeout(guard.current);
      if (!key) return;
      label(key);
      if (key === "Block") guard.current = window.setTimeout(() => record(key), 400);
      else record(key);
    },
    [record],
  );
  const move = useCallback(
    ({ x, z }: Direction) => {
      if (Math.hypot(x, z) > 0.25) {
        record("Move");
        label("Move");
      }
    },
    [record],
  );
  return createPortal(
    <div className="fight-night boxing-controller pad-test" data-side={index}>
      <header>
        <Coach close={close} lesson={lesson} bot={bot} hint={lesson.step < 0 ? last : undefined} />
        <button onClick={close}>
          <X /> Done
        </button>
      </header>
      <Pad
        move={move}
        send={press}
        energy={100}
        focus={lesson.skill}
        checked={lesson.drills.slice(0, Math.max(0, lesson.step)).map(([key]) => key)}
      />
    </div>,
    document.body,
  );
}
