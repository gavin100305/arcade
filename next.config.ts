import { networkInterfaces } from "node:os";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Reuse artwork and short loops across guides and rematches. These public
  // filenames are unversioned, so allow background refresh after a day.
  async headers() {
    return [
      "/avatars/:path*", "/players/:path*", "/karts/:path*", "/circuits/:path*",
      "/previews/:path*", "/controls.svg", "/arcade-192.png", "/arcade-512.png", "/arcade-invite.png",
      "/arcade-game-night-light.jpg",
    ].map(source => ({
      source,
      headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }],
    }));
  },
  // Phones use the laptop's LAN address for local pairing and Next dev assets.
  allowedDevOrigins: Object.values(networkInterfaces()).flatMap(entries =>
    (entries ?? []).filter(({ family, address }) =>
      family === "IPv4" && /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(address)
    ).map(entry => entry.address)
  ),
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
