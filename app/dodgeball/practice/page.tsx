"use client";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
const Court = dynamic(() => import("../play"), { ssr: false });
export default function Practice() {
  const router = useRouter();
  return <Court exit={() => router.replace("/games")} />;
}
