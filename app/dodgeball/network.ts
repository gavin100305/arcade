import { reconnectCountdown } from "../couch/reconnect";
import type { Network } from "../boxing/network";
import { DISCONNECT_MS, INPUT_MS, laptopLink } from "../couch/link";
import { screenPeers } from "../couch/screen-peer";
import { raceRelay } from "../couch/relay";
import { pad, idleDisplay } from "../couch/shared";
import { keyboard } from "./drill";
import { lineup, encoder, decoder, validCourt, validKeys } from "./wire";
import { input, carrying, type Rally, type Input } from "./rally";

export function connect(n: Network, s: Rally, tablet: (key: Input) => Input, report?: (stages:string[])=>void) {
  const { players, screen, endpoint, bearer, race } = n,
    remote = screen !== 1;
  const order = lineup(players),
    pads = players.map(pad),
    encode = players.map(() => encoder()),
    decode = players.map(decoder);
  const screens = players.map((p) => p.screen ?? 1);
  const local = players.map((p) => !!p.cpu || (!!p.seat && !p.paired));
  const keys = players
    .flatMap((p, i) => (local[i] && !p.cpu && screens[i] === screen ? [i] : []))
    .map((i, j) => ({ i, k: keyboard(j === 1) }));
  const linked = local.slice(),
    targets = remote ? [1] : [...new Set(screens.filter((x) => x !== 1))];
  const seen = new Map<number, number>(),
    accepted = new Map<number, { epoch: number; seq: number }>();
  const countdown = reconnectCountdown();
  let seq = 0,
    waiting = "Connecting",
    started = false;
  let epoch = Date.now();
  const cache = "arcade.court." + race.id;
  if (!remote)
    try {
      const saved = JSON.parse(sessionStorage.getItem(cache) ?? "null");
      const f = saved?.frame ?? saved;
      if (validCourt(f)) {
        Object.assign(s, f.state);
        decode.forEach((read, i) => {
          const word = saved.cursors?.[i];
          if (!local[i] && Number.isFinite(word) && word >= 0.5 && word < 1) read(word, true);
        });
        epoch = Math.max(epoch, f.epoch + 1);
      }
    } catch {}
  function packet() {
    return { court: 1, state: s, waiting, epoch, seq: ++seq };
  }
  function save() {
    if (!remote)
      try {
        sessionStorage.setItem(
          cache,
          JSON.stringify({ frame: packet(), cursors: decode.map((read) => read.cursor()) }),
        );
      } catch {}
  }
  window.addEventListener("pagehide", save);
  function background() {
    if (document.hidden) save();
  }
  document.addEventListener("visibilitychange", background);
  function status(i: number) {
    const j = order.findIndex((a) => a.i === i),
      p = s.players[j],
      held = carrying(s, j);
    return {
      ...idleDisplay(
        s.phase === "finished"
          ? s.winner < 0
            ? "Draw"
            : s.winner === Math.floor(j / 2)
              ? "You win!"
              : "Match over"
          : waiting ||
              (s.phase === "intro"
                ? "Lineup"
                : s.phase === "ready"
                  ? "Ready · " + Math.ceil((180 - s.age) / 60)
                  : s.phase === "break"
                    ? s.event
                    : p.out
                      ? "On bench"
                      : s.tick - s.at < 34
                        ? s.event
                        : "Ready"),
      ),
      phase:
        s.phase === "finished" ? ("finished" as const) : waiting ? ("waiting" as const) : ("drive" as const),
      rank: j + 1,
      speed: p.target + 1,
      hit: p.out,
      power: held ? (s.players[j ^ 1].out || carrying(s, j ^ 1) ? "Guard" : "Block") : "Catch",
      remaining: held ? Math.ceil((held.deadline - s.tick) / 60) : 0,
    };
  }
  const phones = remote
    ? null
    : laptopLink(
        endpoint,
        bearer,
        race.id,
        players.map((p) => p.id),
        pads,
        status,
        (list) => {
          list.forEach((v, i) => (linked[i] = v === "Connected" || v === "Via server"));
          report?.([...list]);
        },
        local,
        undefined,
        () => true,
      );
  function receive(target: number, data: unknown) {
    const prev = accepted.get(target);
    if (remote) {
      if (
        !validCourt(data) ||
        (prev && (prev.epoch > data.epoch || (prev.epoch === data.epoch && prev.seq >= data.seq)))
      )
        return false;
      Object.assign(s, data.state);
      waiting = data.waiting;
    } else {
      if (
        !validKeys(data) ||
        (prev && (prev.epoch > data.epoch || (prev.epoch === data.epoch && prev.seq >= data.seq)))
      )
        return false;
      data.words.forEach((word, i) => {
        if (local[i] && screens[i] === target) {
          pads[i].steer = word;
          if (prev && prev.epoch !== data.epoch) decode[i](word, true);
        }
      });
    }
    accepted.set(target, { seq: data.seq, epoch: data.epoch });
    seen.set(target, performance.now());
    return true;
  }
  const peers = screenPeers(endpoint, bearer, race.id, remote, targets, receive);
  const sample = () => (remote ? { keys: 1, words: pads.map((p) => p.steer), epoch, seq: ++seq } : packet());
  const relay = raceRelay(
    endpoint + "?screen=" + screen,
    bearer,
    race.id,
    sample,
    (frames) =>
      frames.forEach((f, i) => {
        const target = remote ? 1 : screens[i];
        if (f && target !== screen && !peers.direct(target)) receive(target, f[1]);
      }),
    () => (remote ? [0] : screens.flatMap((x, i) => (x !== 1 && !peers.direct(x) ? [i] : []))),
  );
  function send(urgent = false) {
    if (!started || !targets.length || document.hidden || peers.transmit(sample)) return;
    if (urgent) relay.changed();
    else void relay.tick(65);
  }
  const timer = setInterval(send, 33);
  function sync(r: Network["race"]) {
    phones?.sync(r.offers);
    peers.sync(r);
  }
  sync(race);
  const selected = keys.map(() => -1);
  let event = -1;
  const previous = s.players.map(({ target, action }) => ({ target, action }));
  return {
    remote,
    sync,
    localIndex: order.findIndex(({ i }) => i === keys[0]?.i),
    inputs(until: number) {
      started = true;
      keys.forEach(({ i, k }, j) => {
        const key = k.sample(until),
          u = j === 0 ? tablet(key) : key;
        pads[i] = encode[i](u);
        const targeting = u.target === -2 || (u.target >= 0 && selected[j] !== u.target);
        selected[j] = u.target;
        if (remote && (u.fire || u.pass || u.catch || u.defend || u.cancel || targeting)) send(true);
      });
      const now = performance.now(),
        missing = targets.find((x) => now - (seen.get(x) ?? -Infinity) > DISCONNECT_MS);
      const reason = missing ? "Waiting for screen " + missing : "";
      if (remote) return { waiting: s.phase === "finished" ? "" : reason || waiting };
      const first = linked.indexOf(false),
        paused = reason || (first < 0 ? "" : "Waiting for phone " + (first + 1));
      const reset = !!waiting || !!paused;
      waiting = s.phase === "finished" ? "" : countdown(paused, s.phase === "play", now);
      const inputs = order.map(({ i }) =>
        local[i] && screens[i] !== screen && now - (seen.get(screens[i]) ?? -Infinity) > INPUT_MS
          ? input()
          : decode[i](pads[i].steer, reset),
      );
      return { waiting, inputs };
    },
    // Send the committed state, never the pre-input snapshot. Movement still
    // rides the regular heartbeat. Flush once even after several catch-up ticks.
    flush() {
      if (remote) return;
      let changed = event !== s.serial;
      event = s.serial;
      s.players.forEach(({ target, action }, i) => {
        const last = previous[i];
        if (last.target !== target || last.action !== action) changed = true;
        last.target = target;
        last.action = action;
      });
      if (!changed) return;
      send(true);
      pads.forEach((_, i) => {
        if (!local[i]) phones?.feedback(i);
      });
    },
    dispose() {
      window.removeEventListener("pagehide", save);
      document.removeEventListener("visibilitychange", background);
      clearInterval(timer);
      keys.forEach((a) => a.k.dispose());
      phones?.dispose();
      peers.dispose();
      relay.dispose();
    },
  };
}
