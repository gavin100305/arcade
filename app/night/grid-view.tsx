import { useStage } from "./use-stage";

const load = () => import("./grid");
export function GridView() {
  const canvas = useStage(load);
  return <div className="race">
    <canvas ref={canvas} data-hero />
    <div className="grid-fallback"><i /><i /></div>
    <span className="bot-mark dock race-dock"><i /></span>
  </div>;
}
