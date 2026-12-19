import { soundEnabled, subscribeToSound } from "../ui-sound";
import type { Match } from "./rules";

// Derive cues from the displayed state so repeated network snapshots stay silent.
export function calls() {
  let last: Match["phase"] | undefined,
    counters = 0,
    landed = 0,
    blocks = 0,
    thrown = 0,
    hp = [100, 100];
  return (m: Match) => {
    const previous = last;
    last = m.phase;
    const total = m.stats[0].counters + m.stats[1].counters;
    const counter = total > counters;
    counters = total;
    const count = (field: "landed" | "blocks" | "thrown") =>
      m.stats[0][field] + m.stats[1][field];
    // Practice restores health each tick. The counters still preserve contact
    // when the GPU skips a frame or a relay coalesces updates.
    const clean = count("landed") > landed;
    const guarded = count("blocks") > blocks;
    const launch = count("thrown") > thrown;
    landed = count("landed");
    blocks = count("blocks");
    thrown = count("thrown");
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
    if (hit <= 0 && !clean) {
      if (guarded) return "guard";
      if (launch) return "swing";
      return;
    }
    if (damage.every((d) => d > 0)) return "trade";
    if (counter) return "counter";
    if (m.players.some((p) => p.combo >= 3)) return "combo";
    if (hit >= 21) return "heavy";
    return "hit";
  };
}
const captions = {
  combo: "Combination!",
  counter: "Counter!",
  trade: "Both land!",
  heavy: "Big shot!",
  recovery: "Back on their feet!",
};
// One decaying response drives both the audio bed and the physical stands.
export function crowdResponse() {
  let peak = 0,
    last = 0;
  return (m: Match, t: number, event: ReturnType<ReturnType<typeof calls>>) => {
    peak *= Math.exp(-Math.max(0, t - last) * 1.5);
    last = t;
    if (event === "down" || event === "victory") peak = 1;
    else if (event === "combo" || event === "counter" || event === "trade")
      peak = Math.max(peak, 0.86);
    else if (event === "heavy") peak = Math.max(peak, 0.68);
    else if (event === "hit") peak = Math.min(1, peak + 0.32);
    const danger = m.phase === "fight" && m.players.some((p) => p.hp < 25);
    return Math.max(
      peak,
      m.phase === "winner"
        ? 0.7
        : m.phase === "count"
          ? 0.45
          : danger
            ? 0.26
            : 0,
    );
  };
}
export function ringside() {
  const react = crowdResponse();
  let crowdLevel: AudioParam | undefined;
  let intensity = 0;

  let audio: AudioContext | undefined, noise: AudioBuffer | undefined;
  function stop() {
    if (audio) void audio.close().catch(() => {});
    audio = undefined;
    noise = undefined;
    crowdLevel = undefined;
  }
  function unlock() {
    if (!soundEnabled() || document.hidden) {
      stop();
      return;
    }
    if (!window.AudioContext) return;
    try {
      if (!audio) {
        const ctx = (audio = new AudioContext({ latencyHint: "interactive" }));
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
        crowdLevel = gain.gain;
        gain.gain.value = 0.036;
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
    get intensity() {
      return intensity;
    },
    update(m: Match, t: number) {
      const event = detect(m);
      intensity = react(m, t, event);
      if (audio?.state === "running" && crowdLevel)
        crowdLevel.setTargetAtTime(
          0.036 + 0.089 * intensity,
          audio.currentTime,
          0.12,
        );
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
      } else if (event === "swing") {
        sound(480, 1900, 0.085, 0.105, 0, true);
      } else if (event === "guard") {
        sound(118, 58, 0.16, 0.09);
        sound(660, 220, 0.19, 0.095, 0, true);
      } else if (event) {
        if (event !== "recovery") {
          sound(165, 45, 0.26, 0.21);
          sound(1500, 300, 0.33, 0.14, 0, true);
        }
        if (event !== "hit")
          sound(800, 380, 0.28, event === "down" ? 3.6 : 1.7, 0, true);
        if (
          event in captions &&
          (t > until || event === "counter" || event === "combo")
        ) {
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
