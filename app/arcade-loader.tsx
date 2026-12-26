import "./arcade-loader.css";

type Props = { label?: string; variant?: "page" | "inline" };

// Keep this independent of the homepage's Wave drawing and of the WebGL bundle.
export function ArcadeLoader({ label = "Loading Arcade", variant = "page" }: Props) {
  return <div className="arcade-load" data-variant={variant} role="status">
    <div className="load-reader" aria-hidden="true">
      <div className="load-slot"/>
      <div className="load-bay">
        <div className="load-cart">
          <div className="load-pins"/>
          <div className="load-stamp">Arcade</div>
          <div className="load-visor"><i/><i/></div>
        </div>
      </div>
      <div className="load-click"/>
    </div>
    <div className="load-caption">{label}</div>
  </div>;
}
