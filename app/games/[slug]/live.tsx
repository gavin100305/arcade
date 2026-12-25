import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import type { Selection } from "./theatre";
import type { TrackId } from "@/lib/pairing/lobby";
import type { Slug } from "../catalogue";

export function Live({
  slug,
  track,
  player,
  view,
  aerial,
  paused,
  setPaused,
}: { slug: Slug; track: TrackId; setPaused: (next: boolean) => void } & Selection) {
  const canvas = useRef<HTMLCanvasElement>(null);

  const [failed, setFailed] = useState(false);
  const state = useRef({ player, view, aerial, paused });
  useEffect(() => {
    state.current = { player, view, aerial, paused };
    canvas.current?.dispatchEvent(new Event("previewchange"));
  }, [player, view, aerial, paused]);
  useEffect(() => {
    const abort = new AbortController();
    const element = canvas.current!;
    const { signal } = abort;
    function fallback() {
      if (!signal.aborted) {
        setFailed(true);
        abort.abort();
      }
    }
    element.addEventListener("webglcontextlost", fallback, { signal });
    import("./theatre")
      .then(({ mount }) => mount(element, slug, track, () => state.current, signal))
      .catch(fallback);
    return () => abort.abort();
  }, [slug, track]);
  return (
    <div className="hub-live">
      <canvas
        ref={canvas}
        tabIndex={failed ? -1 : 0}
        aria-label="3D preview. Drag or use the arrow keys to orbit. Home resets the camera."
      />
      {failed ? (
        <span role="status">3D preview unavailable</span>
      ) : (
        <>
          <span className="loading">
            Preparing {slug === "racing" ? "the circuit" : slug === "boxing" ? "the ring" : slug === "football" ? "the pitch" : "the court"}…
          </span>
          <div className="hub-orbit">Drag to look around</div>
          <button
            onClick={() => setPaused(!paused)}
            aria-label={paused ? "Play 3D preview" : "Pause 3D preview"}
          >
            {paused ? <Play size={19} /> : <Pause size={19} />}
          </button>
        </>
      )}
    </div>
  );
}
