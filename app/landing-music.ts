import { useEffect } from "react";
import { getUiAudio, soundEnabled, subscribeToSound } from "./ui-sound";

// Game Night V4, clean score from 1.96s. The file includes a short overlap
// beyond 20 bars at 132 BPM. Blend after decoding to avoid codec padding.
function prepareLoop(buffer: AudioBuffer) {
  const period = Math.round(buffer.sampleRate * 80 * 60 / 132);
  const start = Math.round(buffer.sampleRate * .08);
  const fade = Math.round(buffer.sampleRate * .18);
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const data = buffer.getChannelData(c);
    for (let i = 0; i < fade; i++) {
      const mix = .5 - .5 * Math.cos(Math.PI * i / (fade - 1));
      const head = start + i;
      const tail = period + head;
      data[tail] += (data[head] - data[tail]) * mix;
    }
  }
  return { buffer, duration: period / buffer.sampleRate, start: (start + fade) / buffer.sampleRate };
}

export function useLandingMusic() {
  useEffect(() => {
    if (!window.AudioContext) return;
    const events = new AbortController();
    const { signal } = events;
    let track: ReturnType<typeof prepareLoop> | undefined;
    let loading = false;
    let source: AudioBufferSourceNode | undefined;
    let gain: GainNode | undefined;
    let offset = 0;
    let started = 0;

    function pause() {
      if (!source || !gain || !track) return;
      const now = source.context.currentTime;
      offset = (offset + now - started) % track.duration;
      gain.gain.setTargetAtTime(0, now, .012);
      source.stop(now + .06);
      source = gain = undefined;
    }

    async function sync(event?: Event) {
      if (signal.aborted || document.hidden || !soundEnabled()) return pause();
      if (source) {
        const audio = getUiAudio();
        if (audio.state !== "running") void audio.resume().catch(() => {});
        return;
      }
      if (loading) return;
      loading = true;
      try {
        const audio = getUiAudio();
        if (audio.state !== "running") {
          // A saved preference can precede the first browser-allowed gesture.
          if (!event?.isTrusted && navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
          void audio.resume().catch(() => {});
        }
        if (!track) {
          const response = await fetch("/game-night.mp3", { signal });
          if (!response.ok) return;
          track = prepareLoop(await audio.decodeAudioData(await response.arrayBuffer()));
        }
        if (signal.aborted || document.hidden || !soundEnabled()) return;
        source = audio.createBufferSource();
        source.buffer = track.buffer;
        source.loop = true;
        source.loopStart = track.start;
        source.loopEnd = track.start + track.duration;
        gain = audio.createGain();
        source.connect(gain).connect(audio.destination);
        started = audio.currentTime;
        gain.gain.setValueAtTime(0, started);
        gain.gain.linearRampToValueAtTime(.24, started + .55);
        source.start(started, track.start + offset);
      } catch {
        // The controls remain usable offline or if audio decoding is unavailable.
        source = undefined;
      } finally {
        loading = false;
      }
    }

    const unsubscribe = subscribeToSound(sync);
    document.addEventListener("visibilitychange", sync, { signal });
    document.addEventListener("click", sync, { signal });
    document.addEventListener("keydown", sync, { signal });
    queueMicrotask(() => void sync());
    return () => {
      events.abort();
      unsubscribe();
      pause();
    };
  }, []);
}
