import { ArrowUp, ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { InstallButton } from "../install";
import { FooterLogo } from "./footer-logo";
import { useStage } from "./use-stage";
import "./footer.css";

const loadPark = () => import("./park");

export function Footer({ phone }: { phone: boolean }) {
  const park = useStage(loadPark);
  return (
    <footer className="arcade-footer">
      <div className="footer-park">
        <canvas ref={park} aria-hidden />
        <FooterLogo />
        <nav className="footer-dock" aria-label="Footer" data-reveal>
          <div className="footer-links">
            {phone ? <Link href="/join">Join room</Link> : <Link href="/games">Game library</Link>}
            <a href="#how">How to play</a>
            {phone ? <a href="#games">Highlights</a> : <Link href="/tv" prefetch={false}>Play on TV</Link>}
            {phone ? <a href="#players">Meet the bots</a> : <Link href="/profile">My profile</Link>}
          </div>
        </nav>
      </div>
      <div className="footer-base">
        <div className="wrap">
          <div className="footer-credits">
            <p>Built by{" "}
              <a href="https://github.com/gavin100305" target="_blank" rel="noopener noreferrer" aria-label="Gavin Soares on GitHub">
                Gavin Soares <ArrowUpRight aria-hidden />
              </a>
            </p>
            <p><span>Phone controls </span>inspired by{" "}
              <a href="https://codex-24-tt.vercel.app/" target="_blank" rel="noopener noreferrer">
                SPIN Tennis <ArrowUpRight aria-hidden />
              </a>
            </p>
          </div>
          <div className="footer-tools">
            <InstallButton />
            <a className="return-home" href="#home" aria-label="Back to top" title="Back to top">
              <ArrowUp aria-hidden />
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
