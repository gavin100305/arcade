import { headers } from "next/headers";
import { notFound } from "next/navigation";
import Studio from "./studio";

export default async function StudioPage() {
  if (process.env.NODE_ENV !== "development") notFound();

  // The dev server also serves players on Wi-Fi. Keep testing tools off that URL.
  const host = (await headers()).get("host") ?? "";
  if (!/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(host)) notFound();

  return <Studio />;
}
