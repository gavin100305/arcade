import { reconnectCountdown } from "../couch/reconnect";
import type { Race, Seat } from "@/lib/pairing/lobby";
import { DISCONNECT_MS, INPUT_MS, laptopLink } from "../couch/link";
import { raceRelay } from "../couch/relay";
import { screenPeers } from "../couch/screen-peer";
import { pad, idleDisplay } from "../couch/shared";
import { validFrame } from "../couch/steering";
import { boutInputs, encoder, readBout, ordering, releaseInput } from "./wire";
import { advice } from "./highlights";
import { contactTime, moves, type Action } from "./combat";
import type { Match } from "./rules";

export type Network = {
  screen: number;
  players: Seat[];
  endpoint: string;
  bearer: string;
  race: Race;
};
export function cornerCue(p: Match["players"][number]) {
  if (p.counterWindow > 0) return "Counter now";
  if (!p.action) return "";
  if (p.connected) return "Landed";
  if (p.blocked) return "Blocked";
  if (moves[p.action][2] && p.elapsed + 1e-8 >= contactTime(p.action))
    return "Recovery";
  return p.action;
}
export function connect(
  { screen, players, endpoint, bearer, race }: Network,
  state: Match,
  report?: (stages:string[])=>void,
) {
  const remote = screen !== 1,
    keyboard = players.map((p) => !!p.cpu || (!!p.seat && !p.paired));
  const pads = players.map(pad),
    local = encoder();
  const screens = players.map((p) => p.screen ?? 1);
  const controls = boutInputs(
    players.map((_, i) =>
      !players[i].cpu && keyboard[i] && screens[i] === screen ? local.sample : () => pads[i],
    ),
  );
  const targets = remote
    ? [1]
    : Array.from(new Set(screens.filter((n) => n !== 1)));
  const seen = new Map<number, number>();
  const accept = ordering(),
    epoch = Date.now();
  const countdown = reconnectCountdown();
  let seq = 0,
    waiting = "Connecting",
    started = false;
  const key = "arcade.bout." + race.id;
  if (!remote) {
    try {
      const cached = JSON.parse(sessionStorage.getItem(key) ?? "null");
      const saved = readBout(cached);
      if (saved) Object.assign(state, saved.boxing);
    } catch {
      /* Storage is optional. */
    }
  }
  function save() {
    if (remote) return;
    try {
      sessionStorage.setItem(
        key,
        JSON.stringify({ boxing: state, waiting, epoch, seq }),
      );
    } catch {
      /* Private browsing */
    }
  }
  window.addEventListener("pagehide", save);
  const linked = keyboard.slice();
  const phones = remote
    ? null
    : laptopLink(
        endpoint,
        bearer,
        race.id,
        players.map((p) => p.id),
        pads,
        (i) => ({
          ...idleDisplay(
            waiting ||
              (state.phase === "break"
                ? advice(state, i)
                : state.phase === "walkout"
                  ? "Walkouts"
                  : state.phase === "replay"
                    ? "Knockout"
                    : state.phase === "intro"
                      ? "Get ready"
                      : state.phase === "count"
                        ? "Count " + Math.min(10, Math.floor(state.age) + 1)
                        : state.phase),
          ),
          hit: state.players[i].stun > 0,
          speed: state.players[i].hp,
          remaining: state.players[i].energy,
          rank: state.round,
          phase: waiting
            ? "waiting"
            : state.phase === "winner"
              ? "finished"
              : state.phase === "break"
                ? "paused"
                : "drive",
          power:
            state.phase === "winner"
              ? state.winner === i
                ? "Victory"
                : "Defeat"
              : !waiting && state.phase === "fight"
                ? cornerCue(state.players[i])
                : "",
        }),
        (list) => {
          list.forEach((stage, i) => (linked[i] = stage === "Connected" || stage === "Via server"));
          report?.([...list]);
        },
        keyboard,
        undefined,
        () => state.phase === "fight",
        releaseInput,
      );
  function receive(target: number, data: unknown) {
    if (remote) {
      const packet = readBout(data);
      if (!packet || !accept(packet)) return false;
      seq = packet.seq;
      Object.assign(state, packet.boxing);
      waiting = packet.waiting;
    } else {
      if (!validFrame(data) || !data[5]) return false;
      const slot = screens.indexOf(target);
      if (slot >= 0 && keyboard[slot])
        Object.assign(pads[slot], {
          steer: data[0],
          gas: data[1],
          brake: data[2],
        });
    }
    seen.set(target, performance.now());
    return true;
  }
  const peers = screenPeers(
    endpoint,
    bearer,
    race.id,
    remote,
    targets,
    receive,
  );
  function sample() {
    if (!remote) return { boxing: state, waiting, epoch, seq: ++seq };
    const input = local.sample();
    return [
      input.steer,
      input.gas,
      input.brake,
      false,
      false,
      started && !document.hidden,
    ];
  }
  const stamps = new Map<number, number>();
  const relay = raceRelay(
    endpoint + "?screen=" + screen,
    bearer,
    race.id,
    sample,
    (packets) =>
      packets.forEach((packet, i) => {
        const target = remote ? 1 : screens[i];
        if (!packet || !target || target === screen || packet[0] <= (stamps.get(target) ?? 0)) return;
        stamps.set(target, packet[0]);
        if (!peers.direct(target)) receive(target, packet[1]);
      }),
    () => remote ? [0] : screens.flatMap((n, i) => n !== 1 && !peers.direct(n) ? [i] : []),
  );
  function sync(data: Race) {
    phones?.sync(data.offers);
    peers.sync(data);
  }
  sync(race);
  function transmit(urgent = false) {
    if (!targets.length || document.hidden || !started) return;
    if (peers.transmit(sample)) return;
    if (urgent) relay.changed();
    else void relay.tick(65);
  }
  const timer = setInterval(transmit, 33);
  const lastStatus = ["", ""];
  return {
    remote,
    sync,
    press(action: Action | null, resume = false) {
      local.press(action, resume);
      if (remote) transmit(true);
    },
    feedback() {
      // Share the exact wind-up and contact ticks with the other screen,
      // including keyboard attacks. The relay retains its rate limit.
      let changed = false;
      state.players.forEach((p, i) => {
        const status =
          state.phase +
          cornerCue(p) +
          (p.stun > 0) +
          ":" +
          state.stats[i].landed +
          ":" +
          state.stats[i].blocks;
        if (lastStatus[i] === status) return;
        lastStatus[i] = status;
        changed = true;
        if (!keyboard[i]) phones?.feedback(i);
      });
      if (changed) transmit(true);
    },
    move: local.move,
    directions: controls.directions,
    tick() {
      started = true;
      // Results and votes travel independently of the live pad heartbeats.
      if (state.phase === "winner") return (waiting = "");
      const now = performance.now();
      if (!remote) screens.forEach((target, i) => {
        if (target !== screen && keyboard[i] && now - (seen.get(target) ?? -Infinity) >= INPUT_MS)
          releaseInput(pads[i]);
      });
      const missing = targets.find(
        (target) => now - (seen.get(target) ?? -Infinity) >= DISCONNECT_MS,
      );
      const reason = missing ? "Waiting for screen " + missing : "";
      if (remote) return reason || waiting;
      const phone = linked.indexOf(false);
      const paused = countdown(
        reason || (phone < 0 ? "" : "Waiting for phone " + (phone + 1)),
        state.phase === "fight", now,
      );
      // The first heartbeat after a host reload can still carry a released
      // strike from before the pause. Consume its sequence before restarting.
      if (waiting && !paused) {
        controls.baseline();
      }
      waiting = paused;
      return waiting;
    },
    inputs: controls.inputs,
    fresh: controls.fresh,
    dispose() {
      window.removeEventListener("pagehide", save);
      clearInterval(timer);
      phones?.dispose();
      peers.dispose();
      relay.dispose();
    },
  };
}
