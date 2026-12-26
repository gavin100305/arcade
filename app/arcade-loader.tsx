import "./arcade-loader.css";

type Props = { label?: string; variant?: "page" | "inline" | "boot" };

// The first frame is server-rendered. The animation needs no images, JS or GPU context.
export function ArcadeLoader({ label = "Loading Arcade", variant = "page" }: Props) {
  return <div className="arcade-load" data-variant={variant} role="status" aria-label={label}>
    <div className="charge" aria-hidden="true">
      <div className="charge-stage">
        <div className="charge-shadow"/>
        <div className="charge-orbit"/>
        <div className="charge-bot">
          <div className="charge-aerial"/>
          <div className="charge-shell">
            <div className="charge-glass"><i/><i/></div>
          </div>
        </div>
        <div className="charge-orbit charge-front"/>
        <svg viewBox="0 0 300 180" fill="none" strokeWidth="6" strokeLinejoin="round" strokeLinecap="round">
          <path d="M65 34h20m-10-10v20" stroke="#ff5248"/>
          <circle cx="245" cy="50" r="9" stroke="#ffb21a"/>
          <path d="M45 109l-9 17h19z" stroke="#38b999"/>
          <path d="M219 134l15 15m-15 0 15-15" stroke="#629dff"/>
        </svg>
      </div>
      {variant !== "inline" && <div className="charge-brand">Arcade<i/></div>}
      <div className="charge-meter">{[0,1,2,3,4,5,6].map(n => <i key={n}/>)}</div>
      {variant !== "boot" && <div className="charge-label">{label}</div>}
    </div>
  </div>;
}
