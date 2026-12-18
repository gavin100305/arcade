import { soundEnabled, subscribeToSound } from "../ui-sound";
import type { Match } from "./rules";

// Derive cues from the displayed state so repeated network snapshots stay silent.
export function calls() {
  let last: Match["phase"] | undefined,
    hp = [100, 100];
  return (m: Match) => {
    const previous = last;
    last = m.phase;
    const damage = m.players.map((p, i) => hp[i] - p.hp);
    hp = m.players.map((p) => p.hp);
    if (previous !== last) {
      if (last === "winner") return "victory";
      if (last === "break") return "bell";
      if (last === "fight") return previous === "count" ? "recovery" : "bell";
      if (last === "count") return "down";
    }
    if (last !== "fight") return;
    const hit = Math.max(...damage);
    if (hit <= 0) return;
    if (damage.every((d) => d > 0)) return "trade";
    if (m.players.some((p) => p.combo >= 3)) return "combo";
    if (hit >= 21) return "heavy";
    return "hit";
  };
}
const captions = {
  combo: "Three in a row!",
  trade: "Both land!",
  heavy: "Big shot!",
  recovery: "Back on their feet!",
};
export function ringside() {
  let audio: AudioContext | undefined, noise: AudioBuffer | undefined;
  function stop() {
    if (audio) void audio.close().catch(() => {});
    audio = undefined;
    noise = undefined;
  }
  function unlock() {
    if (!soundEnabled() || document.hidden) {
      stop();
      return;
    }
    if (!window.AudioContext) return;
    try {
      if (!audio) {
        const ctx = (audio = new AudioContext());
        noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
        const data = noise.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
        const crowd = ctx.createBufferSource(),
          filter = ctx.createBiquadFilter(),
          gain = ctx.createGain();
        crowd.buffer = noise;
        crowd.loop = true;
        filter.type = "bandpass";
        filter.frequency.value = 460;
        gain.gain.value = 0.045;
        crowd.connect(filter).connect(gain).connect(ctx.destination);
        crowd.start();
      }
      if (audio.state !== "running") void audio.resume().catch(() => {});
    } catch {
      stop();
    }
  }
  const off = subscribeToSound(unlock);
  window.addEventListener("pointerdown", unlock);
  window.addEventListener("keydown", unlock);
  document.addEventListener("visibilitychange", unlock);
  unlock();
  function sound(
    hz: number,
    end: number,
    volume: number,
    duration: number,
    delay = 0,
    air = false,
  ) {
    if (!audio || audio.state !== "running") return;
    const t = audio.currentTime + delay,
      gain = audio.createGain();
    const source = air ? audio.createBufferSource() : audio.createOscillator();
    let pitch: AudioParam;
    if ("buffer" in source) {
      source.buffer = noise ?? null;
      source.loop = true;
      const band = audio.createBiquadFilter();
      band.type = "bandpass";
      pitch = band.frequency;
      source.connect(band).connect(gain);
    } else {
      pitch = source.frequency;
      source.connect(gain);
    }
    pitch.setValueAtTime(hz, t);
    pitch.exponentialRampToValueAtTime(end, t + duration);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(
      volume,
      t + (air && duration > 1 ? 0.22 : 0.006),
    );
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    gain.connect(audio.destination);
    source.start(t);
    source.stop(t + duration);
  }
  const detect = calls();
  let until = 0,
    text = "";
  return {
    update(m: Match, t: number) {
      const event = detect(m);
      if (event === "bell" || event === "victory") {
        for (const offset of event === "victory" ? [0, 0.27, 0.54] : [0]) {
          [805, 1262, 1850, 2910].forEach((f, i) =>
            sound(f, f * 0.997, 0.105 / (1 + i), 1.65 - i * 0.24, offset),
          );
        }
        if (event === "victory") {
          sound(920, 390, 0.42, 6, 0, true);
          [392, 494, 587, 784].forEach((f, i) =>
            sound(f, f, 0.1, 0.85, 0.9 + i * 0.15),
          );
        }
      } else if (event) {
        if (event !== "recovery") {
          sound(165, 45, 0.26, 0.21);
          sound(1500, 300, 0.33, 0.14, 0, true);
        }
        if (event !== "hit")
          sound(800, 380, 0.28, event === "down" ? 3.6 : 1.7, 0, true);
        if (event in captions && t > until) {
          text = captions[event as keyof typeof captions];
          until = t + 1.05;
        }
      }
      if (m.phase !== "fight") until = 0;
      return t < until ? text : "";
    },
    dispose() {
      off();
      stop();
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
      document.removeEventListener("visibilitychange", unlock);
    },
  };
}
