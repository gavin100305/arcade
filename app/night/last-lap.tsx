import { useEffect, useRef } from "react";
import "./last-lap.css";

function Kart({ color }: { color: "red" | "gold" }) {
  return <svg className={color} viewBox="0 0 32 21" fill="#211c1b">
    <path d="M1 11h7v3h13v-3h2v2h4v1h3v2h2v3H2v-3h1v-3H1z" />
    <path fill="currentColor" d="M1 11h6v1H1zm5 3h8v1h6v-2h5v1h3v2h3v1H5z" />
    <path fill="#fff7da" d="M13 16h6v2h-6zm10-2h3v1h-3z" />
    <g className="lap-driver">
      <path d="M10 0h9v1h2v2h1v5h-1v2h-7v1h2v1h3v2h-6v-2h-3v-2H8V8H7V3h1V1h2z" />
      <path fill="currentColor" d="M10 1h9v1h1v1h-6v1h-1v4h1v1h-4V8H8V3h1V2h1zm1 9h3v2h2v2h-5z" />
      <path fill="#fff7da" d="M10 1h6v1h-6zm5 4h1v2h-1zm4 0h1v2h-1zm-9 0h2v2h-2z" />
      <path fill="#211c1b" d="M19 11h2v3h-2z" />
    </g>
    {[4,21].map(x => <g key={x} transform={`translate(${x} 14)`}>
      <path d="M2 0h4v1h1v1h1v3H7v1H6v1H2V6H1V5H0V2h1V1h1z" />
      <path fill="#fff7da" d="M3 2h2v3H3z" />
      <path fill="#827774" d="M3 4h2v1H3z" />
    </g>)}
  </svg>;
}

export function LastLap() {
  const track = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = track.current!;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      node.classList.add("arrived");
      observer.disconnect();
    }, { threshold: .6 });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return <div className="last-lap" aria-hidden ref={track}>
    <svg className="lap-palms" viewBox="0 0 36 23">
      <path fill="#9d5436" d="M10 23v-8h1V7h2v8h1v8zm17 0v-6h-1v-6h2v6h1v6z" />
      <path fill="#21836a" d="M0 8V6h3V5h6V4H7V2H5V0h4v1h2v2h2v2h2V3h3V2h5v2h-3v2h-4v1h4v2h2v3h-3v-2h-3V9h-3v2h-2V9H8v2H6v3H3v-4h2V8zm24 5h-2v-2h3V9h-2V7h3v1h2v2h2V8h4v2h-2v1h4v2h-5v2h-2v-2h-3v2h-2z" />
      <path fill="#74b946" d="M0 8V6h3V5h6v1H5v1H3v1zm13-3h2V3h3V2h5v1h-4v1h-3v2h-3zm16 6h2V9h3v1h-2v2h-3z" />
    </svg>
    <div className="lap-straight">
      <Kart color="red" />
      <Kart color="gold" />
    </div>
    <svg className="lap-flag" viewBox="0 0 16 22">
      <path fill="currentColor" d="M0 0h2v22H0z" />
      <path fill="#fff9ea" d="M2 1h12v9H2z" />
      <path fill="#211c1b" d="M2 1h3v3H2zm6 0h3v3H8zM5 4h3v3H5zm6 0h3v3h-3zM2 7h3v3H2zm6 0h3v3H8z" />
    </svg>
  </div>;
}
