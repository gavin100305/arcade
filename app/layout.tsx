import { InstallProvider } from "./install";
import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import { ButtonSounds } from "./button-sounds";
import "./globals.css";
import "./motion.css";

const displayFont = localFont({
  src: "./fonts/anybody-latin.woff2",
  weight: "100 900",
  variable: "--arcade-font-display",
  declarations: [{ prop: "font-stretch", value: "50% 150%" }],
});

const bodyFont = localFont({
  src: "./fonts/atkinson-hyperlegible-next-latin.woff2",
  weight: "200 800",
  variable: "--arcade-font-body",
});

export const viewport: Viewport = { themeColor: "#191715" };

const shareImage = {
  url: "/arcade-game-night-light.jpg",
  type: "image/jpeg",
  width: 1200,
  height: 630,
  alt: "Arcade. Your phone is the controller. Wave greets you between a robot boxer and a footballer.",
};

export const metadata: Metadata = {
  metadataBase: new URL(process.env.ARCADE_PAIRING_ORIGIN || "https://grabarcade.vercel.app"),
  openGraph: { type: "website", siteName: "Arcade", images: [shareImage] },
  twitter: { card: "summary_large_image", images: [shareImage] },
  title: "Arcade",
  appleWebApp: { capable: true, title: "Arcade" },
  description: "A browser-based arcade where phones become controllers.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" data-scroll-behavior="smooth" className={`${displayFont.variable} ${bodyFont.variable}`} suppressHydrationWarning>
      <head>
        {/* Apply the saved preference before first paint. CSS handles the system default. */}
        <script dangerouslySetInnerHTML={{ __html: `
          // Capture the one-shot install event even before hydration.
          addEventListener("beforeinstallprompt", event => {
            event.preventDefault();
            window.arcadePrompt = event;
          });
          if (location.pathname === "/" && !location.search && !location.hash &&
              matchMedia("(prefers-reduced-motion: no-preference)").matches &&
              performance.getEntriesByType("navigation")[0]?.type !== "back_forward") {
            const root = document.documentElement;
            const events = new AbortController();
            const finish = () => {
              root.removeAttribute("data-boot");
              events.abort();
            };
            performance.mark("arcade-boot");
            root.setAttribute("data-boot", "");
            for (const type of ["pointerdown", "keydown", "scroll", "pagehide"]) {
              addEventListener(type, finish, { signal: events.signal, passive: true });
            }
            setTimeout(finish, 2300);
          }
          try {
            const theme = localStorage.getItem("arcade.theme");
            if (theme === "light" || theme === "dark") document.documentElement.classList.add(theme);
          } catch {}
        ` }} />
      </head>
      <body><ButtonSounds /><InstallProvider>{children}</InstallProvider></body>
    </html>
  );
}
