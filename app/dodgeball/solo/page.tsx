import { notFound } from "next/navigation";
import { SoloRoom } from "../../lobby/console";

export default function Solo() {
  if (process.env.NODE_ENV === "production") notFound();
  return <SoloRoom game="Dodgeball" />;
}
