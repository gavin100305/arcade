import { duration, filmLength } from "./timing";
import { soundEnabled } from "../ui-sound";

// The film clock drives the score so seeking never queues a backlog of beats.
export function score() {
  let audio: AudioContext | undefined,
    beat = -1;
  function unlock() {
    if (!soundEnabled() || !window.AudioContext) return;
    try {
      audio ??= new AudioContext();
      void audio.resume().catch(() => {});
    } catch {
      /* Silent playback remains available. */
    }
  }
  function tone(
    hz: number,
    end: number,
    type: OscillatorType,
    gain: number,
    length: number,
  ) {
    if (!audio) return;
    const start = audio.currentTime,
      osc = audio.createOscillator(),
      env = audio.createGain();
    osc.type = type;
    osc.frequency.value = hz;
    osc.frequency.exponentialRampToValueAtTime(end, start + length);
    env.gain.setValueAtTime(0.0001, start);
    env.gain.exponentialRampToValueAtTime(gain, start + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, start + length);
    osc.connect(env).connect(audio.destination);
    osc.start();
    osc.stop(start + length);
  }
  function update(t: number, paused: boolean) {
    if (!audio || !soundEnabled() || paused || t < 0 || t >= filmLength) return;
    const next = Math.floor(t * 4);
    if (beat === next) return;
    beat = next;
    if (t >= 2 * duration) {
      if (next === 8 * duration)
        for (const f of [762, 1067, 1588]) tone(f, f, "sine", 0.055, 1.7);
      return;
    }
    const root = t < duration ? 73.42 : 55;
    const riff =
      t < duration ? [0, 7, 12, 7, 0, 3, 10, 7] : [0, 0, 3, 0, 7, 5, 3, -2];
    const hz = root * 2 ** (riff[beat % 8] / 12);
    if (beat % 2 === 0) tone(144, 38, "sine", 0.17, 0.22);
    tone(hz, hz, "triangle", 0.086, 0.28);
    if (beat % 4 === 2) tone(310, 77, "triangle", 0.055, 0.13);
    if (beat % 8 === 0 || beat % 8 === 6)
      for (const f of [hz * 4, hz * 6]) tone(f, f, "sawtooth", 0.012, 0.4);
  }
  return {
    unlock,
    update,
    dispose() {
      void audio?.close();
    },
  };
}
