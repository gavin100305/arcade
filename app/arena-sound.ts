import { soundEnabled, subscribeToSound } from "./ui-sound";
export function arenaSound() {
  let crowdLevel: AudioParam | undefined;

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
  function sound(hz: number, end: number, volume: number, duration: number, delay = 0, air = false) {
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
    gain.gain.exponentialRampToValueAtTime(volume, t + (air && duration > 1 ? 0.22 : 0.006));
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    gain.connect(audio.destination);
    source.start(t);
    source.stop(t + duration);
  }
  return {
    sound,
    crowd(intensity: number) {
      if (audio?.state === "running" && crowdLevel)
        crowdLevel.setTargetAtTime(0.036 + 0.089 * intensity, audio.currentTime, 0.12);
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
