"use client";

import { Download, X } from "lucide-react";
import Image from "next/image";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import "./install.css";

interface InstallPrompt extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const Install = createContext<null | (() => void)>(null);

function instructions() {
  const ua = navigator.userAgent;
  if (!window.isSecureContext) return "Open Arcade over HTTPS in your browser to install it.";
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1))
    return "Open Arcade in Safari. Tap Share, then Add to Home Screen. Turn on Open as Web App if shown, then tap Add.";
  if (/Android/.test(ua))
    return "Open Arcade in Chrome. Tap the three dots, choose Add to Home screen, then Install.";
  if (/Macintosh/.test(ua) && /Safari/.test(ua) && !/Chrome/.test(ua))
    return "In Safari, choose File → Add to Dock, then click Add.";
  return "In Chrome or Edge, look for the install icon in the address bar or the install option in the browser menu. If you already installed Arcade, open it from your apps.";
}

export function InstallProvider({ children }: { children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [guide, setGuide] = useState("");
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" })
        .catch(() => console.warn("Arcade offline screen unavailable."));
    }
    const standalone = matchMedia("(display-mode: standalone)");
    function complete() {
      dialog.current?.close();
      setInstalled(true);
    }
    if (standalone.matches || ("standalone" in navigator && navigator.standalone)) complete();
    window.addEventListener("appinstalled", complete);
    return () => window.removeEventListener("appinstalled", complete);
  }, []);

  async function install() {
    const target = window as Window & { arcadePrompt?: InstallPrompt };
    const prompt = target.arcadePrompt;
    if (prompt) {
      delete target.arcadePrompt;
      try {
        await prompt.prompt();
        if ((await prompt.userChoice).outcome === "accepted") setInstalled(true);
        return;
      } catch {
        // The browser can revoke an earlier prompt after navigation.
      }
    }
    setGuide(instructions());
    dialog.current?.showModal();
  }

  return (
    <Install.Provider value={installed ? null : install}>
      {children}
      <dialog className="install-guide" ref={dialog} aria-labelledby="install-title">
        <form method="dialog">
          <button aria-label="Close install instructions"><X size={20} /></button>
          <Image src="/arcade-192.png" alt="" width={68} height={68} unoptimized />
          <h2 id="install-title">Install Arcade</h2>
          <p>{guide}</p>
          <button>Got it</button>
        </form>
      </dialog>
    </Install.Provider>
  );
}

export function InstallButton() {
  const install = useContext(Install);
  return install && (
    <button type="button" className="install-arcade" title="Install Arcade" aria-label="Install Arcade" onClick={install}>
      <Download size={19} aria-hidden /><span>Install Arcade</span>
    </button>
  );
}
