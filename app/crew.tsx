import Image from "next/image";
import { BootArt } from "./boot-art";
export function Athlete({ id, preload = false }: { id: string; preload?: boolean }) {
  return <Image unoptimized fill src={`/players/${id}.webp`} alt="" draggable={false} preload={preload} />;
}

export function Crew(){return (
      <div className="crew">
        {[["boxing", "rumble"], ["wave", "wave"], ["football", "flare"]].map(([role, id]) => (
          <div className={`actor ${role}`} key={role}>
            <div>
              <Athlete id={id} preload />
              {role === "wave" && <BootArt />}
            </div>
          </div>
        ))}
      </div>
)}
