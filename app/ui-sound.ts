"use client";

const soundKey = "arcade.sound";
const changeEvent = "arcade:sound-change";
let preference: boolean | undefined;
let context: AudioContext | undefined;
let chime: GainNode | undefined;
let greeted = false;

export function getUiAudio() {
  return context ??= new AudioContext();
}

// A short pickup, two climbing notes and a sustained fifth. Start only from
// a user gesture so an autoplay block cannot queue sound for a later page.
export function greet() {
  if (greeted || !soundEnabled() || !window.AudioContext) return false;
  try {
    const audio = getUiAudio();
    if (audio.state !== "running") void audio.resume().catch(() => {});
    const bus = chime = audio.createGain();
    bus.connect(audio.destination);
    const start = audio.currentTime;
    for (const [pitch, offset, duration] of [
      [196, 0, .19], [392, .045, .13], [493.88, .12, .14], [659.25, .195, .17],
      [587.33, .30, .34], [880, .30, .43],
    ]) {
      const voice = audio.createOscillator();
      const level = audio.createGain();
      const at = start + offset;
      voice.type = pitch < 500 ? "triangle" : "sine";
      voice.frequency.setValueAtTime(pitch * .985, at);
      voice.frequency.exponentialRampToValueAtTime(pitch, at + .022);
      level.gain.setValueAtTime(.0001, at);
      level.gain.exponentialRampToValueAtTime(.052, at + .012);
      level.gain.exponentialRampToValueAtTime(.0001, at + duration);
      voice.connect(level).connect(bus);
      voice.start(at);
      voice.stop(at + duration);
    }
    greeted = true;
    return true;
  } catch { return false; }
}

const sounds = {
  tap: [520],
  select: [540, 710],
  confirm: [392, 523, 784],
};

export function soundEnabled() {
  if (preference !== undefined) return preference;
  try {
    return localStorage.getItem(soundKey) === "on";
  } catch {
    return false;
  }
}

export function subscribeToSound(update: () => void) {
  function onStorage(event: StorageEvent) {
    if (event.key === soundKey || event.key === null) {
      preference = undefined;
      update();
    }
  }
  window.addEventListener(changeEvent, update);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(changeEvent, update);
    window.removeEventListener("storage", onStorage);
  };
}

export function setSoundEnabled(enabled: boolean) {
  preference = enabled;
  try { localStorage.setItem(soundKey, enabled ? "on" : "off"); } catch { /* Keep the current preference. */ }
  window.dispatchEvent(new Event(changeEvent));
  if (!enabled) chime?.disconnect();
  else if (!document.querySelector("#home") || !greet()) playUiSound("confirm");
}

export function playUiSound(kind: keyof typeof sounds = "tap") {
  if (!soundEnabled() || !window.AudioContext) return;
  try {
    const audio = getUiAudio();
    if (audio.state !== "running") void audio.resume().catch(() => {});
    sounds[kind].forEach((frequency, index) => {
      const note = audio.createOscillator();
      const envelope = audio.createGain();
      const time = audio.currentTime + index * 0.045;
      note.type = "triangle";
      note.frequency.value = frequency;
      envelope.gain.setValueAtTime(0.001, time);
      envelope.gain.exponentialRampToValueAtTime(0.05, time + 0.009);
      envelope.gain.exponentialRampToValueAtTime(0.001, time + 0.085);
      note.connect(envelope).connect(audio.destination);
      note.start(time);
      note.stop(time + 0.09);
    });
  } catch { /* Audio availability must never block a control. */ }
}
