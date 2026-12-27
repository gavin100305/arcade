import { useEffect } from "react";
import { Athlete } from "../crew";
import { useChapter } from "./chapter";
import { Switch } from "./switch";
import { useStage } from "./use-stage";
import "./rooms.css";

const loadRoom = () => import("./room");
const modes = ["Couch", "Online", "Hybrid"];
const moments = [
  ["Good luck keeping the", "peace.", "Share one laptop and bring a phone each. Whoever gets the best seat has to share the snacks."],
  ["Two cities. One", "room.", "Send a laptop code to a friend. You each get your own screen and a front row seat to the rematch."],
  ["Bring both", "couches.", "Team up on one screen and challenge a group on another. One room code links the two homes."],
];

export function Rooms() {
  const { index, ref, select } = useChapter(3);
  const canvas = useStage(loadRoom);
  useEffect(() => { canvas.current?.dispatchEvent(new Event("redraw")); }, [index, canvas]);
  return <section className="night-beat night-rooms" ref={ref} aria-label="Ways to play">
    <div className="night-frame wrap">
      <div className="night-caption">
        <div key={index}>
          <h2>{moments[index][0]} <em>{moments[index][1]}</em></h2>
          <p>{moments[index][2]}</p>
        </div>
        <Switch label="Room setup" items={modes} index={index} select={select} />
      </div>
      <button className="night-model" aria-label="Make the players cheer"
        onClick={() => canvas.current?.dispatchEvent(new Event("cheer"))}>
        <canvas ref={canvas} data-mode={index} />
        <span><Athlete id="wave" /><Athlete id="rumble" /></span>
      </button>
    </div>
  </section>;
}
