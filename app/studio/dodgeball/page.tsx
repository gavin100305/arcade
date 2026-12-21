import { headers } from "next/headers";
import { notFound } from "next/navigation";
import CourtStudy from "./study";

export default async function CourtPage() {
  if (process.env.NODE_ENV !== "development") notFound();
  const host = (await headers()).get("host") ?? "";
  if (!/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(host)) notFound();
  return <CourtStudy />;
}
