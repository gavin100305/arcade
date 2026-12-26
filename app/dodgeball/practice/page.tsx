"use client";
import { ArcadeLoader } from "../../arcade-loader";
import dynamic from "next/dynamic";
import { Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
const Court = dynamic(() => import("../play"), { ssr: false, loading: () => <ArcadeLoader/> });
function Drill() {
  const bot = useSearchParams().get("bot");
  const router = useRouter();
  return <Court practiceBot={bot} exit={() => router.replace("/games")} />;
}
export default function Practice() {
  return (
    <Suspense>
      <Drill />
    </Suspense>
  );
}
