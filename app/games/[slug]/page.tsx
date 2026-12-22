import { notFound } from "next/navigation";
import { games, isPlayable, playable } from "../catalogue";
import { buildPath } from "../../track/circuit";
import { circuits } from "./guide";
import { GamePage } from "./game-page";

export const dynamicParams = false;
export function generateStaticParams() {
  return Object.keys(playable).map((slug) => ({ slug }));
}

type Props = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const game = games.find((item) => item.id === slug);
  return game && { title: game.title + " · Arcade", description: game.copy };
}

// Generate the route from the playable course at build time. Keep Three.js on the server.
function circuitRoutes() {
  return circuits.map((id) => {
    const path = buildPath(id);
    const points = path.getSpacedPoints(210);
    const xs = points.map((p) => p.x),
      zs = points.map((p) => p.z);
    const left = Math.min(...xs),
      top = Math.min(...zs);
    const width = Math.max(...xs) - left,
      height = Math.max(...zs) - top;
    const scale = Math.min(200 / width, 130 / height);
    const line = points
      .map(({ x, z }) =>
        [
          Math.round(100 + (x - left - width / 2) * scale),
          Math.round(65 + (z - top - height / 2) * scale),
        ].join(","),
      )
      .join(" ");
    return { line, km: (path.getLength() / 1000).toFixed(2) };
  });
}

export default async function Page({ params }: Props) {
  const { slug } = await params;
  if (!isPlayable(slug)) notFound();
  return <GamePage key={slug} slug={slug} routes={slug === "racing" ? circuitRoutes() : undefined} />;
}
