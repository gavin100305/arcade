import { soundEnabled } from "../ui-sound";
import type { Impact } from "./physics";

function synth() {
  const audio = new AudioContext(),
    out = audio.createGain();
  out.gain.value = 0;
  out.connect(audio.destination);
  const motor = audio.createOscillator(),
    filter = audio.createBiquadFilter(),
    volume = audio.createGain();
  motor.type = "sawtooth";
  motor.frequency.value = 42;
  filter.frequency.value = 240;
  volume.gain.value = 0.045;
  motor.connect(filter).connect(volume).connect(out);
  motor.start();
  const harmonic = audio.createOscillator(), mix = audio.createGain();
  harmonic.type = "triangle";
  mix.gain.value = 0.42;
  harmonic.connect(mix).connect(filter);
  harmonic.start();
  const buffer = audio.createBuffer(1, audio.sampleRate, audio.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const tyres = audio.createBufferSource(),
    squeal = audio.createBiquadFilter(),
    slip = audio.createGain();
  tyres.buffer = buffer;
  tyres.loop = true;
  squeal.type = "bandpass";
  squeal.frequency.value = 1750;
  squeal.Q.value = 7;
  slip.gain.value = 0;
  tyres.connect(squeal).connect(slip).connect(out);
  tyres.start();
  function cheer(duration: number) {
    const t = audio.currentTime;
    for (const hz of [470, 890, 1450]) {
      const crowd = audio.createBufferSource(), voices = audio.createBiquadFilter(), swell = audio.createGain();
      crowd.buffer = buffer;
      crowd.loop = true;
      voices.type = "bandpass";
      voices.Q.value = 3;
      voices.frequency.setValueAtTime(hz, t);
      voices.frequency.linearRampToValueAtTime(hz*1.33, t+0.48);
      voices.frequency.linearRampToValueAtTime(hz, t+duration);
      swell.gain.setValueAtTime(0, t);
      swell.gain.linearRampToValueAtTime(0.085, t+0.32);
      swell.gain.exponentialRampToValueAtTime(0.001, t+duration);
      crowd.connect(voices).connect(swell).connect(out);
      crowd.start(t, Math.random());
      crowd.stop(t+duration);
    }
  }
  return {
    enabled(active: boolean) {
      if (active && audio.state === "suspended") void audio.resume().catch(() => {});
      out.gain.setTargetAtTime(active ? 1 : 0, audio.currentTime, 0.012);
    },
    update(speed: number, drift: boolean | number, gas: boolean) {
      const now = audio.currentTime;
      const gear = Math.min(4, Math.floor(speed / 38));
      const rpm = 38 + 14 * gear + (speed - 38 * gear) * 1.32 + (gas ? 10 : 0);
      motor.frequency.setTargetAtTime(rpm, now, 0.065);
      harmonic.frequency.setTargetAtTime(rpm * 2.015, now, 0.08);
      squeal.frequency.setTargetAtTime(1100 + speed * 5 + Number(drift) * 310, now, 0.055);
      filter.frequency.setTargetAtTime(170 + speed * 1.8 + (gas ? 110 : 0), now, 0.09);
      volume.gain.setTargetAtTime(gas ? 0.065 : 0.032, now, 0.05);
      slip.gain.setTargetAtTime(Number(drift) * 0.28, now, 0.04);
    },
    victory() {
      cheer(4);
      const start = audio.currentTime;
      volume.gain.setTargetAtTime(0, start, 0.22);
      slip.gain.setTargetAtTime(0, start, 0.08);
      [392, 493.88, 587.33, 784, 987.77, 1174.66].forEach((hz, i) => {
        const t = start + i * 0.105;
        const tone = audio.createOscillator(),
          level = audio.createGain();
        tone.type = "triangle";
        tone.frequency.value = hz;
        level.gain.setValueAtTime(0, t);
        level.gain.linearRampToValueAtTime(0.135, t + 0.018);
        level.gain.exponentialRampToValueAtTime(0.001, t + (i < 3 ? 0.4 : 1.35));
        tone.connect(level).connect(out);
        tone.start(t);
        tone.stop(t + 1.4);
      });
    },
    signal(go: boolean) {
      if (go) cheer(2.5);
      const note = audio.createOscillator(),
        level = audio.createGain(),
        now = audio.currentTime;
      note.frequency.value = go ? 1046 : 523;
      level.gain.setValueAtTime(0.1, now);
      level.gain.exponentialRampToValueAtTime(0.001, now + (go ? 0.55 : 0.19));
      note.connect(level).connect(out);
      note.start(now);
      note.stop(now + 0.56);
    },
    hit(hit: Impact) {
      const now = audio.currentTime,
        power = Math.min(1, hit.strength / 12);
      const punch = audio.createOscillator(),
        gain = audio.createGain();
      punch.frequency.setValueAtTime(160, now);
      punch.frequency.exponentialRampToValueAtTime(38, now + 0.16);
      gain.gain.setValueAtTime(0.42 * power, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      punch.connect(gain).connect(out);
      punch.start(now);
      punch.stop(now + 0.25);
      const snap = audio.createBufferSource(),
        tone = audio.createBiquadFilter(),
        level = audio.createGain();
      snap.buffer = buffer;
      tone.frequency.value = hit.kind === "rail" ? 4500 : 2100;
      level.gain.setValueAtTime(0.66 * power, now);
      level.gain.exponentialRampToValueAtTime(0.001, now + 0.27);
      snap.connect(tone).connect(level).connect(out);
      snap.start(now);
      snap.stop(now + 0.28);
    },
    dispose() {
      void audio.close();
    },
  };
}
export function motorAudio() {
  let engine: ReturnType<typeof synth> | undefined;
  return {
    enable(active: boolean) {
      try {
        if (active && soundEnabled() && window.AudioContext) engine ??= synth();
        engine?.enabled(active && soundEnabled());
      } catch {
        /* Continue driving when audio is unavailable. */
      }
    },
    update(speed: number, drift: boolean | number, gas: boolean) {
      engine?.update(speed, drift, gas);
    },
    hit(hit: Impact) {
      engine?.hit(hit);
    },
    signal(go: boolean) {
      engine?.signal(go);
    },
    victory() {
      engine?.victory();
    },
    dispose() {
      engine?.dispose();
    },
  };
}
