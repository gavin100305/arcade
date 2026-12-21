import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    start_url: "/",
    scope: "/",
    name: "Arcade",
    short_name: "Arcade",
    description: "Play on a laptop or tablet. Pair your phone as a controller.",
    display: "standalone",
    background_color: "#191715",
    theme_color: "#191715",
    categories: ["games", "entertainment"],
    icons: [
      { src: "/arcade-192.png", sizes: "192x192", type: "image/png" },
      { src: "/arcade-512.png", sizes: "512x512", type: "image/png" },
      { src: "/arcade-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [{ name: "Join a room", url: "/join" }, { name: "Solo Dodgeball", url: "/dodgeball/solo" }],
  };
}
