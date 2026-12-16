"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { UserRound } from "lucide-react";
import { loadGuest, storageKey, type Avatar, type Guest } from "./guest";
import "./badge.css";

export function Portrait({ id, face = "Calm" }: { id: Avatar; face?: Guest["expression"] }) {
  return <Image unoptimized width={384} height={384} draggable={false} alt=""
    src={`/avatars/${id}-${face.toLowerCase()}.webp`} />;
}

export function Badge({ guest }: { guest: Partial<Guest> }) {
  return (
    <span className="guest-badge" data-frame={guest.frame} aria-hidden="true">
      <span data-scene={guest.background}>
        {guest.avatar
          ? <Portrait key={guest.avatar + String(guest.expression)} id={guest.avatar} face={guest.expression} />
          : <UserRound strokeWidth={1.4} />}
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

export function Profile({ tick }: { tick: () => void }) {
  const guest = useGuest();
  return <Link className="guest-trigger" href="/profile" aria-label="Player profile"
    title={guest?.confirmed ? guest.username : "Create your profile"} onClick={tick}>
    {guest?.confirmed ? <Badge guest={guest} /> : <UserRound />}
  </Link>;
}
