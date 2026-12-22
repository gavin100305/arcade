import { DISCONNECT_MS, INPUT_MS } from "./link";
import { screenPeers } from "./screen-peer";
import { raceRelay } from "./relay";
import { controls, validFrame, type Key } from "./steering";
import { pad, type Pad } from "./shared";
import { packFrame, unpackFrame, validSnapshot, type Feed } from "../track/snapshot";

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
  update: (missing: number[], paused: boolean, countdown: number) => void,
) {
  const local = racers.findIndex((r) => r.keyboard && r.screen === screen);
  const input = pads[local] ?? pad();
  const seen = racers.map(() => -Infinity);
  const stamps = racers.map(() => -Infinity);
  let previous = "";
  const remote = feed.remote;
  const targets = remote ? [1] : [...new Set(racers.map((r) => r.screen).filter((n) => n !== 1))];
  function receive(target: number, v: unknown) {
    if (remote) {
      if (!validSnapshot(v) || v.cars.length !== racers.length) return false;
      // A delayed HTTP fallback response can overlap the direct path.
      const last = feed.frame;
      if (last && performance.now() - seen[0] < DISCONNECT_MS && v.time + 0.001 < last.time) return false;
      seen[0] = performance.now();
      feed.frame = v;
    } else {
      if (!validFrame(v)) return false;
      racers.forEach((r, i) => {
        if (r.screen !== target) return;
        seen[i] = v[5] ? performance.now() : -Infinity;
        if (r.keyboard)
          Object.assign(
            pads[i],
            v[5]
              ? {
                  steer: v[0],
                  gas: v[1],
                  brake: v[2],
                  drift: v[3],
                  recover: pads[i].recover || v[4],
                }
              : pad(),
          );
      });
    }
    return true;
  }
  const peers = screenPeers(endpoint, bearer, id, remote, targets, (target, data) =>
    receive(target, remote ? unpackFrame(data) : data),
  );
  const directSample = () => (remote ? sample() : packFrame(feed.capture!()));
  function sample() {
    if (!remote) return feed.capture!();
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
  }
  const relay = raceRelay(
    endpoint + "?screen=" + screen,
    bearer,
    id,
    () => {
      if (remote) return sample();
      return JSON.parse(
        JSON.stringify(sample(), (_, v) => (typeof v === "number" ? Math.round(v * 10000) / 10000 : v)),
      );
    },
    (packets) => {
      packets.forEach((packet, i) => {
        const target = remote ? 1 : racers[i]?.screen;
        if (!target || (!remote && target === 1) || !packet || packet[0] <= stamps[i])
          return;
        stamps[i] = packet[0];
        if (!peers.direct(target)) receive(target, packet[1]);
      });
    },
    () => remote ? [0] : racers.flatMap((r, i) => r.screen !== 1 && !peers.direct(r.screen) ? [i] : []),
  );
  function changed() {
    if (remote && !peers.transmit(directSample)) relay.changed();
  }
  function tick() {
    if (!feed.capture) return;
    const now = performance.now();
    const missing: number[] = [];
    if (remote) {
      if (now - seen[0] > DISCONNECT_MS || feed.frame?.waiting) missing.push(0);
    } else {
      racers.forEach((r, i) => {
        if (r.screen === 1) return;
        if (now - seen[i] > INPUT_MS && r.keyboard) Object.assign(pads[i], pad());
        if (now - seen[i] > DISCONNECT_MS) missing.push(i);
      });
    }
    const paused = !!feed.frame?.paused;
    const countdown = feed.frame?.countdown ?? 0;
    const status = missing.join(",") + ":" + paused + ":" + countdown;
    if (status !== previous) {
      previous = status;
      update(missing, paused, countdown);
    }
    if (!peers.transmit(directSample))
      void relay.tick(feed.results ? 500 : feed.paused || feed.waiting ? 250 : 75);
  }
  const timer = setInterval(tick, 25);
  const detach = local >= 0 ? bindKeyboard(input, feed, changed) : undefined;
  return {
    metrics: () => Promise.all(targets.map(async target =>
      "Screen " + target + " · " + (peers.direct(target) ? await peers.timing(target) : relay.timing()))),
    sync: peers.sync,
    dispose() {
      peers.dispose();
      clearInterval(timer);
      relay.dispose();
      detach?.();
    },
  };
}

export function bindKeyboard(input: Pad, feed: Feed, changed = () => {}) {
  const held = new Set<Key>();
  function key(event: KeyboardEvent) {
    const k = keys[event.code];
    if (!k || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.type === "keydown" && (feed.results || (event.code === "Space" && event.target instanceof HTMLButtonElement && (feed.paused || feed.waiting))))
      return;
    event.preventDefault();
    if (event.repeat) return;
    if (event.type === "keydown") held.add(k);
    else held.delete(k);
    const next = controls(held, null, false);
    next.recover = input.recover || (k === "recover" && event.type === "keydown");
    Object.assign(input, next);
    changed();
  }
  function clear() {
    held.clear();
    Object.assign(input, pad());
    changed();
  }
  window.addEventListener("keydown", key);
  window.addEventListener("keyup", key);
  window.addEventListener("blur", clear);
  document.addEventListener("visibilitychange", clear);
  return () => {
    window.removeEventListener("keydown", key);
    window.removeEventListener("keyup", key);
    window.removeEventListener("blur", clear);
    document.removeEventListener("visibilitychange", clear);
  };
}
