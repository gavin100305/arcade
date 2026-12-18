import { raceRelay } from "./relay";
import { controls, validFrame, type Key } from "./steering";
import { pad, type Pad } from "./shared";
import { validSnapshot, type Feed } from "../track/snapshot";

const keys: Record<string, Key> = {
  ArrowLeft: "left",
  KeyA: "left",
  ArrowRight: "right",
  KeyD: "right",
  ArrowUp: "gas",
  KeyW: "gas",
  ArrowDown: "brake",
  KeyS: "brake",
  Space: "drift",
  KeyR: "recover",
};

export function screens(
  endpoint: string,
  bearer: string,
  id: string,
  screen: number,
  racers: { keyboard: boolean; screen: number }[],
  pads: Pad[],
  feed: Feed,
  update: (missing: number[], paused: boolean) => void,
) {
  const local = racers.findIndex((r) => r.keyboard && r.screen === screen);
  const input = pads[local] ?? pad();
  const held = new Set<Key>();
  const seen = racers.map(() => -Infinity);
  const stamps = racers.map(() => -Infinity);
  let previous = "";
  const remote = feed.remote;
  const relay = raceRelay(
    endpoint + "?screen=" + screen,
    bearer,
    id,
    () => {
      if (!remote) {
        // Round for transport only. The simulation retains full precision.
        return JSON.parse(
          JSON.stringify(feed.capture!(), (_, v) => (typeof v === "number" ? Math.round(v * 10000) / 10000 : v)),
        );
      }
      const frame = [
        input.steer,
        input.gas,
        input.brake,
        input.drift,
        input.recover,
        feed.loaded && !document.hidden,
      ];
      input.recover = false;
      return frame;
    },
    (packets) => {
      packets.forEach((packet, i) => {
        if (!packet || packet[0] <= stamps[i]) return;
        const [stamp, v] = packet;
        stamps[i] = stamp;
        if (remote) {
          if (!validSnapshot(v) || v.cars.length !== racers.length) return;
          seen[0] = performance.now();
          feed.frame = v;
        } else if (validFrame(v) && racers[i].screen !== 1) {
          seen[i] = v[5] ? performance.now() : -Infinity;
          if (racers[i].keyboard)
            Object.assign(pads[i], {
              steer: v[0],
              gas: v[1],
              brake: v[2],
              drift: v[3],
              recover: pads[i].recover || v[4],
            });
        }
      });
    },
  );
  function key(event: KeyboardEvent) {
    const k = keys[event.code];
    if (!k || local < 0 || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.code === "Space" && event.target instanceof HTMLButtonElement && (feed.paused || feed.waiting))
      return;
    event.preventDefault();
    if (event.repeat) return;
    if (event.type === "keydown") held.add(k);
    else held.delete(k);
    const next = controls(held, null, false);
    next.recover = input.recover || (k === "recover" && event.type === "keydown");
    Object.assign(input, next);
    if (remote) relay.changed();
  }
  function clear() {
    held.clear();
    Object.assign(input, pad());
    if (remote) relay.changed();
  }
  function tick() {
    if (!feed.capture) return;
    const now = performance.now();
    const missing: number[] = [];
    if (remote) {
      if (now - seen[0] > 1500 || feed.frame?.waiting) missing.push(0);
    } else {
      racers.forEach((r, i) => {
        if (r.screen === 1) return;
        if (now - seen[i] > 500 && r.keyboard) Object.assign(pads[i], pad());
        if (now - seen[i] > 1500) missing.push(i);
      });
    }
    const paused = !!feed.frame?.paused;
    const status = missing.join(",") + ":" + paused;
    if (status !== previous) {
      previous = status;
      update(missing, paused);
    }
    void relay.tick(feed.results ? 500 : feed.paused || feed.waiting ? 250 : 75);
  }
  const timer = setInterval(tick, 25);
  window.addEventListener("keydown", key);
  window.addEventListener("keyup", key);
  window.addEventListener("blur", clear);
  document.addEventListener("visibilitychange", clear);
  return () => {
    clearInterval(timer);
    relay.dispose();
    window.removeEventListener("keydown", key);
    window.removeEventListener("keyup", key);
    window.removeEventListener("blur", clear);
    document.removeEventListener("visibilitychange", clear);
  };
}
