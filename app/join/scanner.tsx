"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Camera, Link2, ScanLine, X } from "lucide-react";

export function Scanner({ accept }: { accept: (raw: string) => boolean }) {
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

  return <>
    <div className="join-viewfinder">
      <Image src="/avatars/wave-focused.webp" alt="" width={320} height={320} loading="eager" />
      <video ref={video} muted playsInline autoPlay className={live ? "is-live" : ""} />
      <div className="join-corners" aria-hidden="true"><i/><i/><i/><i/></div>
      <span className="join-lens" role="status"><ScanLine size={14} /> {live ? "SCANNING" : running ? "OPENING CAMERA" : "CAMERA STANDBY"}</span>
    </div>
    <button className="join-primary" onClick={() => {
      setNotice("");
      if (running) { setLive(false); setRunning(false); }
      else if (!navigator.mediaDevices?.getUserMedia) setNotice("Use your phone’s Camera app to scan the QR, or paste the invite below. In-browser scanning needs HTTPS.");
      else setRunning(true);
    }}>{running ? <X/> : <Camera/>}{running ? "Stop camera" : "Open camera"}</button>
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
    {notice && <p role="status" className="join-notice">{notice}</p>}
  </>;
}
