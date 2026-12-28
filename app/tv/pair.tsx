import { useStage } from "../night/use-stage";
import type { ComponentProps } from "react";
import { Ticket } from "./ticket";
import "./pair.css";

const greeters=()=>import("./greeters");
export function Pair(props:ComponentProps<typeof Ticket>) {
  const canvas=useStage(greeters);
  return <section className="tv-pair">
    <h1>Scan to <span>join.</span></h1>
    <div className="tv-pair-scene">
      <canvas ref={canvas} data-greeters aria-hidden="true"/>
      <Ticket {...props}/>
    </div>
  </section>;
}
