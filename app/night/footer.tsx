import { ArrowUp, ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { InstallButton } from "../install";
import { useStage } from "./use-stage";
import "./footer.css";

const loadCrowd = () => import("./footer-crowd");

export function Footer({ phone }: { phone: boolean }) {
  const crowd = useStage(loadCrowd);
  return (
    <footer className="arcade-footer">
      <a className="footer-title" href="#home" aria-label="Arcade home">
        {Array.from("Arcade", letter => <span key={letter} aria-hidden="true">{letter}</span>)}
      </a>
      <canvas className="footer-stands" ref={crowd} aria-hidden />
      <nav className="footer-dock" aria-label="Footer" data-reveal>
        <div className="footer-links">
          {phone ? <Link href="/join">Join room</Link> : <Link href="/games">Game library</Link>}
          <a href="#how">How to play</a>
          {phone ? <a href="#games">Highlights</a> : <Link href="/tv" prefetch={false}>Play on TV</Link>}
          {phone ? <a href="#players">Meet the bots</a> : <Link href="/profile">My profile</Link>}
        </div>
        <div className="footer-tools">
          <InstallButton />
          <a className="return-home" href="#home" aria-label="Back to top" title="Back to top">
            <ArrowUp aria-hidden />
          </a>
        </div>
      </nav>
      <div className="footer-credits">
        <p>Built by{" "}
          <a href="https://github.com/gavin100305" target="_blank" rel="noopener noreferrer" aria-label="Gavin Soares on GitHub">
            Gavin Soares <ArrowUpRight aria-hidden />
          </a>
        </p>
        <p>Phone controls inspired by{" "}
          <a href="https://codex-24-tt.vercel.app/" target="_blank" rel="noopener noreferrer">
            SPIN Tennis <ArrowUpRight aria-hidden />
          </a>
        </p>
      </div>
    </footer>
  );
}
