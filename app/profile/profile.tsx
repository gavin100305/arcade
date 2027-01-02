"use client";
import "./kart-cards.css";

import Image from "next/image";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { useEffect, useState } from "react";
import { UserRound } from "lucide-react";
import { teams, loadGuest, storageKey, type Avatar, type Guest } from "./guest";
import "./badge.css";

export function Portrait({ id, face = "Calm", eager }: { id: Avatar; face?: Guest["expression"]; eager?: boolean }) {
  return <Image unoptimized loading={eager ? "eager" : "lazy"} width={384} height={384} draggable={false} alt=""
    src={`/avatars/${id}-${face.toLowerCase()}.webp`} />;
}

// The racing picker shows the whole car. Profile badges keep the driver's expression.
export function PickArt(props: Parameters<typeof Portrait>[0]) {
  if (!teams.Racing.some(id => id === props.id)) return <Portrait {...props} />;
  return <Image unoptimized loading={props.eager ? "eager" : "lazy"} width={544} height={544}
    data-kart={props.id} draggable={false} alt="" src={`/karts/${props.id}.webp`} />;
}

export function Badge({ guest }: { guest: Partial<Guest> }) {
  return (
    <span className="guest-badge" data-frame={guest.frame} aria-hidden="true">
      <span data-scene={guest.background}>
        {guest.avatar
          ? <Portrait key={guest.avatar + String(guest.expression)} id={guest.avatar} face={guest.expression} />
          : <svg viewBox="0 0 180 180" fill="currentColor" className="guest-placeholder">
              <g transform="rotate(-8 90 84)">
                <rect x="15" y="45" width="150" height="94" rx="32" />
                <rect x="7" y="73" width="166" height="35" rx="12" />
                <path d="M88 50V28" stroke="currentColor" strokeWidth="7" />
                <circle cx="88" cy="23" r="10" />
                <rect x="30" y="62" width="120" height="58" rx="19" fill="var(--soft)" />
                <path d="M76 82c0-15 28-16 28-2 0 10-14 9-14 18" stroke="currentColor" strokeLinecap="round" strokeWidth="7" fill="none" />
                <circle cx="90" cy="109" r="4" />
              </g>
              <ellipse cx="90" cy="163" rx="43" ry="5" opacity=".19" />
            </svg>}
      </span>
    </span>
  );
}

export function useGuest() {
  const [guest, setGuest] = useState<Guest | null>();
  useEffect(() => {
    function sync() { setGuest(loadGuest()); }
    function update(event: StorageEvent) {
      if (event.key === storageKey || event.key === null) sync();
    }
    sync();
    window.addEventListener("storage", update);
    window.addEventListener("pageshow", sync);
    return () => {
      window.removeEventListener("storage", update);
      window.removeEventListener("pageshow", sync);
    };
  }, []);
  return guest;
}

export function Profile() {
  const guest = useGuest();
  const library = usePathname() === "/games";
  return <Link className="guest-trigger" href={library ? "/profile?from=games" : "/profile"} aria-label="Player profile"
    title={guest?.confirmed ? guest.username : "Create your profile"}>
    {guest?.confirmed ? <Badge guest={guest} /> : <UserRound />}
  </Link>;
}
