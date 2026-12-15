import type { Metadata } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import "./globals.css";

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

export const metadata: Metadata = {
  title: "Arcade",
  description: "A browser-based arcade where phones become controllers.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${displayFont.variable} ${bodyFont.variable}`}>
      <body>{children}</body>
    </html>
  );
}
