import Image from "next/image";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ArrowRight, CarFront, Check, ChevronDown, Flag, Minus, Plane, Plus, X } from "lucide-react";
import { trackNames, type TrackId } from "@/lib/pairing/lobby";
import { buildPath } from "./circuit";
import "./circuit-picker.css";

const guide = {
  keys: {
    level: "Sport",
    tip: "Thread the roadblocks and line up the three coastal flyovers.",
    color: "#56dcfa",
  },
  kitsune: {
    level: "Advanced",
    tip: "Brake before the lanterns. The pass narrows to 14 m through the hairpins.",
    color: "#ff93bf",
  },
  canyon: {
    level: "Expert",
    tip: "Take the turquoise boosts uphill. Brake early for the downhill chicane after the twin bridges.",
    color: "#ff9854",
  },
};
const tracks = Object.keys(trackNames) as TrackId[];
function describe(id: TrackId) {
  // Sample the real road without switching the simulation during a preview.
  const route = buildPath(id);
  const points = route.getSpacedPoints(160);
  const heights = points.map((p) => p.y);
  return {
    id,
    ...guide[id],
    name: trackNames[id],
    km: route.getLength() / 1000,
    elevation: Math.round(Math.max(...heights) - Math.min(...heights)),
    outline: "M" + points.map((p) => Math.round(p.x) + "," + Math.round(p.z)).join(" ") + "Z",
  };
}
type Options = {
  track: TrackId;
  laps?: number;
  busy?: boolean;
  offline?: boolean;
  error?: string;
  onSelect: (id: TrackId, laps: number) => Promise<boolean | void>;
};

export function CircuitPicker(props: Options) {
  const [open, setOpen] = useState(false);
  const { track, laps, busy, offline } = props;
  return (
    <>
      <button
        className="race-course"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`Choose circuit, ${trackNames[track]}${laps ? `, ${laps} ${laps === 1 ? "lap" : "laps"}` : ""}`}
        disabled={busy || offline}
        onClick={() => setOpen(true)}
      >
        {laps ? (
          <>
            <Image src={`/circuits/${track}.webp`} width={48} height={36} alt="" unoptimized />
            <span>
              <small>
                {laps} {laps === 1 ? "lap" : "laps"}
              </small>
              {trackNames[track]}
            </span>
          </>
        ) : (
          <>
            <Flag size={15} /> Change circuit
          </>
        )}
        <ChevronDown size={16} />
      </button>
      {open && createPortal(<Picker {...props} close={() => setOpen(false)} />, document.body)}
    </>
  );
}

function Picker({ close, ...props }: Options & { close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const panel = ref.current!;
    panel.showModal();
    panel.querySelector<HTMLButtonElement>('[aria-checked="true"]')?.focus({ preventScroll: true });
    return () => panel.close();
  }, []);
  return (
    <dialog
      className="circuit-dialog"
      ref={ref}
      aria-labelledby="circuit-title"
      onCancel={(e) => {
        e.preventDefault();
        if (!props.busy) close();
      }}
    >
      <CircuitOptions {...props} close={close} onConfirm={async (id, distance) => {
        const same = props.track === id && (props.laps ?? 1) === distance;
        if (same || (await props.onSelect(id, distance))) close();
      }} />
    </dialog>
  );
}

type Settings = Omit<Options, "onSelect"> & {
  close: () => void;
  onConfirm: (id: TrackId, laps: number) => void;
  solo?: { garage: ReactNode; difficulty: ReactNode };
};

export function CircuitOptions({ track, laps, busy, offline, error, close, onConfirm, solo }: Settings) {
  const [routes] = useState(() => tracks.map(describe));
  const [active, setActive] = useState(tracks.indexOf(track));
  const [distance, setDistance] = useState(laps ?? 1);
  const [aerial, setAerial] = useState(!!solo);
  const route = routes[active];
  return (
      <div className="circuit-layout">
        <div className="circuit-scene">
          <div className="circuit-photo">
            <Image
              key={route.id + String(aerial)}
              src={`/circuits/${route.id}${aerial ? "-aerial" : ""}.webp`}
              alt={route.name + (aerial ? " seen from above" : " from the kart")}
              width={1060}
              height={596}
              unoptimized
              loading="eager"
            />
            <div role="group" aria-label="Preview camera">
              <button aria-pressed={!aerial} onClick={() => setAerial(false)}>
                <CarFront size={16} />
                Kart
              </button>
              <button aria-pressed={aerial} onClick={() => setAerial(true)}>
                <Plane size={15} />
                Aerial
              </button>
            </div>
          </div>
          <div className="circuit-notes" aria-live="polite">
            <div style={{ color: route.color }}>
              <Flag size={14} fill="currentColor" /> Circuit 0{active + 1} <span> / </span> {route.elevation}{" "}
              m elevation range
            </div>
            <h3>{route.name}</h3>
            <p>{route.tip}</p>
          </div>
          {solo?.garage}
        </div>
        <div className="circuit-settings">
          <div className="circuit-heading">
            <h2 id="circuit-title">{solo ? "Solo race" : "Choose circuit"}</h2>
            <button disabled={busy} aria-label="Close" onClick={close}>
              <X size={19} />
            </button>
          </div>
          <div
            className="circuit-list"
            role="radiogroup"
            aria-label="Circuit"
            onKeyDown={(e) => {
              if (busy) return;
              const direction = ["ArrowDown", "ArrowRight"].includes(e.key)
                ? 1
                : ["ArrowUp", "ArrowLeft"].includes(e.key)
                  ? -1
                  : 0;
              if (!direction) return;
              e.preventDefault();
              const index = (active + direction + routes.length) % routes.length;
              setActive(index);
              e.currentTarget.querySelectorAll("button")[index].focus();
            }}
          >
            {routes.map((r, i) => (
              <button
                key={r.id}
                role="radio"
                aria-checked={active === i}
                tabIndex={active === i ? 0 : -1}
                disabled={busy}
                onClick={() => setActive(i)}
              >
                <svg viewBox="-475 -330 950 660" aria-hidden="true">
                  <path d={r.outline} fill="none" stroke={r.color} strokeWidth="34" strokeLinejoin="round" />
                  <path
                    d={r.outline}
                    fill="none"
                    stroke="white"
                    strokeWidth="76"
                    pathLength="100"
                    strokeDasharray=".1 99.9"
                    strokeLinecap="round"
                  />
                </svg>
                <span>
                  {r.name}
                  <small>
                    {r.km.toFixed(2)} km · {r.level}
                  </small>
                </span>
                <i>{active === i && <Check size={14} strokeWidth={3} />}</i>
              </button>
            ))}
          </div>
          {laps && (
            <div className="circuit-distance">
              <span>
                Race distance<output>{(distance * route.km).toFixed(2)} km</output>
              </span>
              <div role="group" aria-label="Laps">
                <button
                  aria-label="Fewer laps"
                  disabled={busy || distance <= 1}
                  onClick={() => setDistance(distance - 1)}
                >
                  <Minus size={17} />
                </button>
                <output>
                  {distance} {distance === 1 ? "lap" : "laps"}
                </output>
                <button
                  aria-label="More laps"
                  disabled={busy || distance >= 5}
                  onClick={() => setDistance(distance + 1)}
                >
                  <Plus size={17} />
                </button>
              </div>
            </div>
          )}
          {solo?.difficulty}
          {(offline || error) && <p role="alert">{offline ? "Reconnecting…" : error}</p>}
          <button
            className="circuit-confirm"
            disabled={busy || offline}
            onClick={() => onConfirm(route.id, distance)}
          >
            {busy ? "Saving…" : solo ? "Start race" : laps ? "Confirm circuit" : "View circuit"}
            <ArrowRight size={19} />
          </button>
        </div>
      </div>
  );
}
