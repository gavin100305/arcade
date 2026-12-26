"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { ArrowRight, Camera, Hash, Link2, ScanLine, X } from "lucide-react";

export function Scanner({ accept }: { accept: (raw: string) => boolean }) {
  const [manual, setManual] = useState(false);
  const [code, setCode] = useState("");
  const [checking, setChecking] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const [running, setRunning] = useState(false);
  const [live, setLive] = useState(false);
  const [notice, setNotice] = useState("");
  const [link, setLink] = useState("");

  useEffect(() => {
    if (!running) return;
    const element = video.current!;
    let closed = false;
    let stream: MediaStream | undefined;
    let timer: ReturnType<typeof setTimeout>;
    function stop() {
      closed = true;
      clearTimeout(timer);
      stream?.getTracks().forEach(track => track.stop());
      element.srcObject = null;
    }
    function cancel() {
      stop();
      setRunning(false);
      setLive(false);
    }
    function onHidden() { if (document.hidden) cancel(); }
    async function scan() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
        if (closed) { stream.getTracks().forEach(track => track.stop()); return; }
        stream.getVideoTracks()[0]?.addEventListener("ended", () => {
          if (closed) return;
          cancel();
          setNotice("Camera disconnected. Open it again or paste an invite.");
        }, { once: true });
        element.srcObject = stream;
        await element.play();
        const decode = (await import("jsqr")).default;
        if (closed) return;
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (!ctx) throw new Error();
        setLive(true);
        function frame() {
          if (closed) return;
          if (element.readyState >= 2 && element.videoWidth && element.videoHeight) {
            // Decode only the portion shown by object-fit: cover.
            const { videoWidth, videoHeight, clientWidth, clientHeight } = element;
            const fit = Math.max(clientWidth / videoWidth, clientHeight / videoHeight);
            const width = clientWidth / fit;
            const height = clientHeight / fit;
            const scale = Math.min(1, 800 / Math.max(width, height));
            canvas.width = Math.round(width * scale);
            canvas.height = Math.round(height * scale);
            ctx!.drawImage(element, (videoWidth - width) / 2, (videoHeight - height) / 2,
              width, height, 0, 0, canvas.width, canvas.height);
            const pixels = ctx!.getImageData(0, 0, canvas.width, canvas.height);
            const qr = decode(pixels.data, pixels.width, pixels.height);
            if (qr && accept(qr.data)) { cancel(); return; }
            if (qr) setNotice("Scan the Arcade invite displayed by your host.");
          }
          timer = setTimeout(() => {
            try { frame(); }
            catch {
              cancel();
              setNotice("Couldn’t read the camera. Use your Camera app or paste the invite.");
            }
          }, 175);
        }
        frame();
      } catch (error) {
        if (closed) return;
        cancel();
        setNotice(error instanceof DOMException && error.name === "NotAllowedError"
          ? "Camera access was denied. Allow it in your browser settings, use your phone’s Camera app, or paste the invite."
          : "Camera unavailable. Scan with your phone’s Camera app or paste the invite link below.");
      }
    }
    void scan();
    document.addEventListener("visibilitychange", onHidden);
    window.addEventListener("pagehide", cancel);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", onHidden);
      window.removeEventListener("pagehide", cancel);
    };
  }, [running, accept]);

  async function resolveCode() {
    if (checking || code.length !== 8) return;
    setChecking(true);
    setNotice("");
    try {
      const response = await fetch("/api/pairing/code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      if (!response.ok) {
        setNotice(response.status === 429 ? "Wait a minute before trying another code."
          : response.status === 404 ? "Code not found or expired. Check the host’s screen and try again."
          : "Room lookup is unavailable. Try again shortly.");
        return;
      }
      const { room, invite } = await response.json();
      const hash = new URLSearchParams({ room, invite });
      if (!accept(location.origin + "/join#" + hash)) setNotice("Ask the host to refresh the code.");
    } catch {
      setNotice("Check your connection and try again.");
    } finally {
      setChecking(false);
    }
  }

  return <>
    {manual ? <form className="join-code" onSubmit={event => { event.preventDefault(); void resolveCode(); }}>
      <label htmlFor="room-code">Enter your 8-digit phone code</label>
      <input id="room-code" type="text" inputMode="numeric" autoComplete="one-time-code" autoFocus
        placeholder="0000 0000" required value={code.replace(/^(\d{4})(\d+)/, "$1 $2")}
        disabled={checking} onChange={event => {
          setNotice("");
          setCode(event.target.value.replace(/\D/g, "").slice(0, 8));
        }}/>
      <button className="join-primary" disabled={checking || code.length !== 8}>
        {checking ? "Checking…" : "Continue"}<ArrowRight/>
      </button>
      <button type="button" className="join-alternate" disabled={checking} onClick={()=>{setManual(false);setNotice("");}}><ScanLine size={19}/>Scan QR instead</button>
    </form> : <>
    <div className="join-viewfinder" data-active={running || undefined}>
      {!running && <div className="pair-demo" aria-hidden="true">
        <div className="pair-demo-screen">
          <Image src="/players/wave.webp" alt="" width={256} height={256} loading="eager" unoptimized/>
          <ScanLine/>
        </div>
        <div className="pair-demo-phone"><span className="join-logo"><i/></span></div>
      </div>}
      <video ref={video} muted playsInline autoPlay className={live ? "is-live" : ""} />
      <div className="join-corners" aria-hidden="true"><i/><i/><i/><i/></div>
      {running && <span className="join-lens" role="status"><ScanLine size={14} /> {live ? "SCANNING" : "OPENING CAMERA"}</span>}
    </div>
    <button className="join-primary" onClick={() => {
      setNotice("");
      if (running) { setLive(false); setRunning(false); }
      else if (!navigator.mediaDevices?.getUserMedia) setNotice("Use your phone’s Camera app to scan the QR, or paste the invite below. In-browser scanning needs HTTPS.");
      else setRunning(true);
    }}>{running ? <X/> : <Camera/>}{running ? "Stop camera" : "Scan QR code"}</button>
    <button className="join-alternate" onClick={() => {
      setRunning(false); setLive(false); setManual(true); setNotice("");
    }}><Hash size={19}/>Enter phone code</button>
    <details onToggle={event => {
      if (event.currentTarget.open) { setRunning(false); setLive(false); }
    }}>
      <summary><Link2 size={17}/> Paste an invite link</summary>
      <form onSubmit={event => {
        event.preventDefault();
        if (!accept(link.trim())) setNotice("Use the full Arcade invite link from this host, including the part after #.");
      }}>
        <label htmlFor="room-link">Invite link</label>
        <input id="room-link" type="url" required autoComplete="off" maxLength={2048} value={link} onChange={event => setLink(event.target.value)} placeholder="https://…/join#…" />
        <button className="join-secondary">Use invite</button>
      </form>
    </details>
    </>}
    {notice && <p role="status" className="join-notice">{notice}</p>}
  </>;
}
