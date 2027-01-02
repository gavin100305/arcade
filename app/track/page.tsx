"use client";

import Link from "next/link";
import { CircuitPicker } from "./circuit-picker";
import { useRouter, useSearchParams } from "next/navigation";
import { raceModes, trackNames, validRaceMode, validTrack, type RaceMode, type TrackId } from "@/lib/pairing/lobby";
import { Suspense, useEffect, useRef, useState } from "react";
import { CarFront, Users, Flag, Map, Pause, Play, Plane, SkipForward } from "lucide-react";
import { DriverPanel } from "./driver-panel";
import { length, samples, selectCircuit } from "./circuit";
import type { createTour, View } from "./scene";
import { colors, duration } from "./pickups";
import { positions, racers } from "./race-map";
import "./track.css";

const sections = {
  keys: [
    [-34, "Start grid"],
    [65, "Sunburst Bridge"],
    [202, "Palm chicane"],
    [520, "Lagoon esses"],
    [905, "Clifftop hairpin"],
    [1130, "Skyline run"],
    [1540, "High crossing"],
    [1960, "Double underpass"],
    [2300, "The switchbacks"],
    [2600, "West viaduct"],
  ],
  kitsune: [
    [-34, "Start grid"],
    [85, "Torii climb"],
    [325, "Lantern hairpins"],
    [760, "Summit ridge"],
    [1550, "Shrine switchbacks"],
    [2200, "Valley descent"],
    [3050, "The hook"],
    [3520, "Last hairpin"],
  ],
  city: [
    [-34, "Theatre Row"], [150, "Broadway chicane"], [390, "Market Street"],
    [720, "Heights switchbacks"], [980, "Skyline Drive"], [1320, "Museum hairpin"],
    [1660, "Harbour Bridge"], [2190, "West End"], [2390, "Metro tunnel"],
    [2670,"Depot esses"], [3290,"Last call"],
  ],
  canyon: [
    [-34, "Start grid"],
    [84, "The underpass"],
    [260, "Red rock esses"],
    [715, "Wind farm crest"],
    [953, "The elbow"],
    [1150, "Arch descent"],
    [1630, "Skybridge"],
    [2050, "The corkscrew"],
    [2580, "Twin underpasses"],
    [2850, "West climb"],
    [3300, "Iron bridges"],
    [3640, "Final chicane"],
  ],
} as const;
const views = [
  ["Kart", CarFront],
  ["Flyover", Plane],
  ["Circuit", Map],
  ["Stands", Users],
] as const;
const mapRoute = () =>
  samples
    .filter((_, i) => i % 4 === 0)
    .map(({ point }) => point.x + "," + point.z)
    .join(" ");
export default function Track() {
  return (
    <Suspense>
      <Preview />
    </Suspense>
  );
}
function Preview() {
  const params = useSearchParams();
  const id = params.get("track");
  const mode = params.get("weather");
  const weather = validRaceMode(mode) ? mode : "day";
  const track = validTrack(id) ? id : "keys";
  return <Tour key={track + weather} track={track} weather={weather} />;
}
function Tour({ track, weather }: { track: TrackId; weather: RaceMode }) {
  const router = useRouter();
  const sectors = sections[track];
  const [route, setRoute] = useState("");
  const name = trackNames[track];
  const canvas = useRef<HTMLCanvasElement>(null);
  const markers = useRef<(SVGGElement | null)[]>([]);
  const dot = useRef<SVGCircleElement>(null);
  const scrub = useRef<HTMLInputElement>(null);
  const tour = useRef<ReturnType<typeof createTour> | null>(null);
  const [drive, setDrive] = useState<ReturnType<typeof createTour> | null>(null);
  const [view, setView] = useState<View>("Kart");
  const [play, setPlay] = useState(false);
  const [sector, setSector] = useState(0);
  const [status, setStatus] = useState("Building " + name + "…");
  useEffect(() => {
    let closed = false;
    void import("./scene")
      .then(({ createTour }) => {
        if (closed) return;
        selectCircuit(track, weather);
        setRoute(mapRoute());
        tour.current = createTour(canvas.current!, (d, cars) => {
          if (cars)
            positions(cars).forEach(({ x, y, anchorX, anchorY, rank }, i) => {
              const marker = markers.current[i];
              if (!marker) return;
              marker.setAttribute("transform", "translate(" + x + " " + y + ")");
              const stem = marker.querySelector("line")!;
              stem.setAttribute("x2", String(anchorX - x));
              stem.setAttribute("y2", String(anchorY - y));
              const timer = marker.querySelector(".power-arc")!;
              const { power, remaining } = cars[i];
              if (power) {
                timer.setAttribute("stroke", colors[power]);
                timer.setAttribute("stroke-dasharray", (100 * remaining) / duration[power] + " 100");
              } else if (timer.hasAttribute("stroke")) timer.removeAttribute("stroke");
              const label = marker.querySelector("text")!;
              const title = racers[i].name + ", P" + rank + (cars[i].power ? ", " + cars[i].power : "");
              if (marker.getAttribute("aria-label") !== title) {
                marker.setAttribute("aria-label", title);
                label.textContent = String(rank);
                marker.querySelector("title")!.textContent = title;
              }
            });
          const p = samples[Math.floor((d / length) * samples.length) % samples.length].point;
          dot.current?.setAttribute("cx", String(p.x));
          dot.current?.setAttribute("cy", String(p.z));
          if (scrub.current) scrub.current.value = String((d + 34) % length);
          let i = 0;
          if (d < length - 34) while (i < sectors.length - 1 && d >= sectors[i + 1][0]) i++;
          setSector(i);
        });
        if (track === "city" && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
          tour.current.update("Kart",true);
          setPlay(true);
        }
        setStatus("");
      })
      .catch(() => {
        if (!closed) setStatus("This 3D preview needs WebGL 2. Try enabling hardware acceleration.");
      });
    return () => {
      closed = true;
      tour.current?.dispose();
      tour.current = null;
      selectCircuit("keys");
    };
  }, [sectors, track, weather]);
  function change(mode: View, playing: boolean, d?: number) {
    setView(mode);
    setPlay(playing);
    tour.current?.update(mode, playing, d);
  }
  return (
    <main className="track-preview">
      <canvas ref={canvas} aria-label={name + " 3D race circuit"} />
      {!drive && (
        <div className="course-title">
          <small>
            <Flag size={14} fill="currentColor" /> ARCADE RACING &nbsp; / &nbsp; 0
            {Object.keys(trackNames).indexOf(track) + 1} · {raceModes[weather]}
          </small>
          <h1>{name}</h1>
          {route && (
            <p>
              {(length / 1000).toFixed(2)} km &nbsp; · &nbsp;{" "}
              {track === "keys"
                ? "20 m wide · 3 flyovers"
                : track === "kitsune"
                  ? "14–20 m wide · Mountain hairpins"
                  : track === "city" ? "Four lanes · Oncoming traffic" : "16–20 m wide · 3 bridges"}
            </p>
          )}
          <div className="course-buttons">
            <Link className="enter-drive" href={"/track/solo?track=" + track + "&weather=" + weather}><Flag size={17}/>Solo race</Link>
            <button
              className="race-course"
              disabled={!!status}
              onClick={() => {
                setView("Kart");
                setPlay(false);
                setDrive(tour.current);
              }}
            >
              <CarFront size={21} />
              Practice
            </button>
            <CircuitPicker
              track={track}
              weather={weather}
              onSelect={async (id, _, mode) => {
                router.replace("/track?track=" + id + "&weather=" + mode);
                return true;
              }}
            />
          </div>
        </div>
      )}
      {status && <p role="status">{status}</p>}
      <div className="track-map" data-racing={!!drive} hidden={view === "Stands"}>
        <svg viewBox="-448 -344 896 688" aria-label="Circuit map">
          <polygon points={route} stroke="#192035" strokeWidth="39" fill="none" strokeLinejoin="round" />
          <polygon points={route} stroke="white" strokeWidth="18" fill="none" strokeLinejoin="round" />
          {drive ? (
            racers.map(({ name, color }, i) => (
              <g
                key={name}
                ref={(el) => {
                  markers.current[i] = el;
                }}
                role="img"
              >
                <title />
                <line stroke="#11172c" strokeWidth="9" />
                <circle
                  r={i === 0 ? 38 : 33}
                  fill={color}
                  stroke={i === 3 ? "#ff9942" : "#10162a"}
                  strokeWidth="9"
                />
                <circle
                  className="power-arc"
                  r={i === 0 ? 40 : 36}
                  fill="none"
                  strokeWidth="10"
                  pathLength="100"
                  transform="rotate(-90)"
                />
                <text
                  textAnchor="middle"
                  y="17"
                  fontSize="49"
                  fontWeight="1000"
                  fill={i === 3 ? "white" : "#10162a"}
                />
              </g>
            ))
          ) : (
            <circle ref={dot} r="27" fill="#ffde32" stroke="#151b28" strokeWidth="11" />
          )}
        </svg>
        <span>{sectors[sector][1]}</span>
      </div>
      {drive ? (
        <DriverPanel tour={drive} exit={() => setDrive(null)} />
      ) : (
        <>
          <section aria-label="Track preview controls">
            <div>
              {views.map(([mode, Icon]) => (
                <button
                  key={mode}
                  aria-pressed={view === mode}
                  disabled={!!status}
                  onClick={() =>
                    change(
                      mode,
                      mode === "Stands" ? !matchMedia("(prefers-reduced-motion: reduce)").matches : play,
                    )
                  }
                >
                  <Icon size={17} />
                  {track === "city" && mode === "Stands" ? "Street" : mode}
                </button>
              ))}
            </div>
            <div>
              <button
                className="tour"
                aria-label={play ? "Pause tour" : "Play tour"}
                disabled={!!status}
                onClick={() => change(view, !play)}
              >
                {play ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}
              </button>
              <input
                ref={scrub}
                type="range"
                aria-label="Track position"
                min="0"
                max={length}
                step=".1"
                defaultValue={0}
                disabled={!!status || view === "Circuit" || view === "Stands"}
                onChange={(e) => change(view, false, Number(e.target.value) - 34)}
              />
              <button
                aria-label="Next section"
                title="Next section"
                disabled={!!status}
                onClick={() =>
                  change(
                    view === "Circuit" || view === "Stands" ? "Flyover" : view,
                    play,
                    sectors[(sector + 1) % sectors.length][0],
                  )
                }
              >
                <SkipForward size={19} />
              </button>
            </div>
          </section>
        </>
      )}
    </main>
  );
}
