import Image from "next/image";

export function Crew() {
  return <div className="tv-crew" aria-hidden="true">
    <div className="tv-disc"/>
    {["ember","lucky","wave"].map(id=><Image key={id} src={"/players/"+id+".webp"} width={480} height={520} alt="" unoptimized loading="eager"/>)}
    <svg viewBox="0 0 500 400" fill="none" stroke="currentColor" strokeWidth="7" strokeLinecap="round">
      <path d="M64 107l-27-8m39-9L58 68m38 10-3-26M411 75l10-26m7 38 27-16m-19 35 26 1"/>
    </svg>
  </div>;
}
