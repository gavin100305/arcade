import { useEffect, useRef, useState } from "react";
import { ArcadeLoader } from "../../arcade-loader";
import { Handset } from "./handset";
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
  phone,
}: { phone: boolean; slug: Slug; track: TrackId } & Selection) {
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
      {phone && <Handset slug={slug} />}
      {failed ? (
        <span role="status">3D preview unavailable</span>
      ) : (
        <>
          <ArcadeLoader variant="inline" label={"Preparing the " + ({ racing:"circuit", boxing:"ring", football:"pitch", dodgeball:"court" })[slug] + "…"}/>
          <div className="hub-orbit">Drag to look around</div>
        </>
      )}
    </div>
  );
}
