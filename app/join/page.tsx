import type { Metadata } from "next";
import { Join } from "./join";
import "./join.css";

export const metadata: Metadata = { title: "Join a room · Arcade", referrer: "no-referrer" };
export default function JoinPage() { return <Join />; }
