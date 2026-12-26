import Link from "next/link";
import { Gamepad2, ScanLine } from "lucide-react";
import { Preferences } from "./preferences";
import { LostBot } from "./lost-bot";
import "./not-found.css";

export const metadata = { title: "404 · Page not found · Arcade" };

export default function NotFound() {
  return <div className="lost-arcade">
    <header>
      <Link href="/" aria-label="Arcade home"><i aria-hidden/>Arcade</Link>
      <div><Preferences/></div>
    </header>
    <main>
      <LostBot/>
      <h1><span className="sr-only">404 · </span>Page not found<span>.</span></h1>
      <p>Looks like this link came unplugged.</p>
      <nav aria-label="Get back to Arcade">
        <Link href="/games?console=1" prefetch={false} className="host-button"><Gamepad2/>Game library</Link>
        <Link href="/join" prefetch={false}><ScanLine/>Join room</Link>
      </nav>
    </main>
  </div>;
}
