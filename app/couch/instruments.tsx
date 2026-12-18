import { memo } from "react";
import { Shield, Zap, Disc3 } from "lucide-react";
import type { Readout } from "./shared";

const marks = Array.from({ length: 41 }, (_, i) => i);
const Scale = memo(function Scale() {
  return (
    <svg viewBox="0 0 200 200" aria-hidden>
      {marks.map((i) => (
        <g key={i} transform={"rotate(" + (-132 + 6.6 * i) + " 100 100)"}>
          <path
            d={i % 5 ? "M100 18v5" : "M100 17v10"}
            stroke={i > 33 ? "#ff5c41" : i % 5 ? "#758094" : "#e1e8f2"}
            strokeWidth={i % 5 ? 1.25 : 2.3}
          />
          {i % 10 === 0 && (
            <text
              x="100"
              y="38"
              textAnchor="middle"
              fill={i === 40 ? "#ff8264" : "#b1bdce"}
              fontWeight="800"
              fontSize="9"
              transform={"rotate(" + (132 - 6.6 * i) + " 100 35)"}
            >
              {i * 5}
            </text>
          )}
        </g>
      ))}
    </svg>
  );
});
export function Instruments({ data, practice }: { data: Readout; practice: boolean }) {
  const power = data.phase === "drive" ? data.power : "";
  return (
    <div className="instruments">
      <div className="speed-clock">
        <div
          className="rev-lights"
          style={{ "--rev": Math.min(264, data.speed * 1.32) + "deg" } as React.CSSProperties}
        />
        <Scale />
        <div className="speed-face">
          <span>{practice ? "TEST" : data.rank ? "P" + data.rank : "—"}</span>
          <output>{data.speed}</output>
          <b>KM/H</b>
        </div>
        <div className="steer-meter">
          <i />
        </div>
      </div>
      <div className="readout" data-power={power || undefined}>
        {power ? (
          <>
            {power === "Shield" ? <Shield /> : power === "Grip" ? <Disc3 /> : <Zap />}
            {power} · {data.remaining}s
          </>
        ) : (
          data.label || "Sunburst Keys"
        )}
      </div>
    </div>
  );
}
