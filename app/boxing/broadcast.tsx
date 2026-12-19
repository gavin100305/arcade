import type { Match } from "./rules";
import { duration } from "./timing";
import { advice } from "./highlights";
import type { Boxer } from "./walkout";
export function Broadcast({
  m,
  hasClip,
  names,
  ids,
  skip,
}: {
  m: Match;
  hasClip: boolean;
  names: string[];
  ids: Boxer[];
  skip?: () => void;
}) {
  if (m.phase === "walkout") {
    const side = Math.floor(m.age / duration);
    return (
      <>
        {side < 2 && m.age % duration < 11 && (
          <div key={side} className="fighter-credit" data-side={side}>
            <small>
              {side ? "Blue" : "Red"} corner ·{" "}
              {ids[side] === "boxing" ? "Boxer" : ids[side]}
            </small>
            <strong>{names[side]}</strong>
          </div>
        )}
        {skip && (
          <button className="skip-show" onClick={skip}>
            Skip entrances
          </button>
        )}
      </>
    );
  }
  if (m.phase === "replay")
    return (
      <div className="ko-flag">
        {hasClip ? "KO replay · 0.45×" : "Knockout"}
      </div>
    );
  if (m.phase === "break")
    return (
      <div className="corner-talk">
        {names.map((n, i) => (
          <div key={i}>
            <strong>{n}</strong>
            {advice(m, i)}
          </div>
        ))}
      </div>
    );
  if (m.phase !== "winner") return null;
  return (
    <div className="fight-card">
      {names.map((n, i) => {
        const s = m.stats[i];
        return (
          <div key={i}>
            <strong>{n}</strong>
            <span>
              Landed{" "}
              <b>
                {s.landed}/{s.thrown}
              </b>
            </span>
            <span>
              Blocks <b>{s.blocks}</b>
            </span>
            <span>
              Counters <b>{s.counters}</b>
            </span>
            <span>
              Knockdowns <b>{s.downs}</b>
            </span>
            <span>
              Best combo <b>{s.best}</b>
            </span>
          </div>
        );
      })}
    </div>
  );
}
