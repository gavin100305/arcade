import { notFound } from "next/navigation";
import { isPlayable, playable } from "../../catalogue";
import { Demonstration } from "../demonstration";

export const dynamicParams = false;
export const metadata = { robots: { index: false, follow: false } };
export function generateStaticParams() {
  return Object.keys(playable).map((game) => ({ game }));
}

// An isolated landscape viewport keeps controller media queries, shortcuts
// and full-screen styling separate from the scrollable game guide.
export default async function Preview({ params }: { params: Promise<{ game: string }> }) {
  const { game } = await params;
  if (!isPlayable(game)) notFound();
  return <Demonstration game={game} />;
}
