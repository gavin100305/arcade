"use client";

const soundKey = "arcade.sound";
const changeEvent = "arcade:sound-change";
let preference: boolean | undefined;
let context: AudioContext | undefined;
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
  if (enabled) playUiSound("confirm");
}

export function playUiSound(kind: keyof typeof sounds = "tap") {
  if (!soundEnabled() || !window.AudioContext) return;
  try {
    const audio = context ??= new AudioContext();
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
