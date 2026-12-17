import type { Metadata } from "next";
import type { ReactNode } from "react";

// The room code stays in the URL fragment. Crawlers see only this public card.
const title = "You’re invited to an Arcade room";
const description = "Open the link on your laptop, pick your bot and join your friends. Play with your keyboard or pair your phone as a controller.";
const image = {
  url: new URL("/arcade-invite.png", process.env.ARCADE_PAIRING_ORIGIN || "https://grabarcade.vercel.app"),
  width: 1200,
  height: 630,
  alt: "Arcade’s yellow robot waves hello. You’re invited. Join the room on your laptop.",
};

export const metadata: Metadata = {
  title,
  description,
  openGraph: { type: "website", siteName: "Arcade", title, description, images: [image] },
  twitter: { card: "summary_large_image", title, description, images: [image] },
};

export default function LobbyLayout({ children }: { children: ReactNode }) {
  return children;
}
