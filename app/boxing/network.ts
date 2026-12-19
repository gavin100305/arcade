import type { Race, Seat } from "@/lib/pairing/lobby";
import { laptopLink } from "../couch/link";
import { raceRelay } from "../couch/relay";
import { screenPeers } from "../couch/screen-peer";
import { pad, idleDisplay } from "../couch/shared";
import { validFrame } from "../couch/steering";
import { direction, decoder, encoder, readBout, ordering } from "./wire";
import { advice } from "./highlights";
import type { Match } from "./rules";
import type { Action } from "./combat";

export type Network = {
  screen: number;
  players: Seat[];
  endpoint: string;
  bearer: string;
  race: Race;
};
export function connect(
  { screen, players, endpoint, bearer, race }: Network,
  state: Match,
) {
  const remote = screen !== 1,
    keyboard = players.map((p) => !!p.seat && !p.paired);
  const pads = players.map(pad),
    decode = players.map(() => decoder()),
    local = encoder();
  const screens = players.map((p) => p.screen ?? 1);
  const targets = remote
    ? [1]
    : Array.from(new Set(screens.filter((n) => n !== 1)));
  const seen = new Map<number, number>();
  const accept = ordering(),
    epoch = Date.now();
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
                ? state.players[i].counterWindow > 0
                  ? "Counter now"
                  : (state.players[i].action ?? "")
                : "",
        }),
        (list) =>
          list.forEach(
            (stage, i) =>
              (linked[i] = stage === "Connected" || stage === "Via server"),
          ),
        keyboard,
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
        Object.assign(pads[slot], { steer: data[0], gas: data[1] });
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
      false,
      false,
      false,
      started && !document.hidden,
    ];
  }
  const relay = raceRelay(
    endpoint + "?screen=" + screen,
    bearer,
    race.id,
    sample,
    (packets) =>
      packets.forEach((packet, i) => {
        const target = remote ? 1 : screens[i];
        if (packet && target !== screen && !peers.direct(target))
          receive(target, packet[1]);
      }),
  );
  function sync(data: Race) {
    phones?.sync(data.offers);
    peers.sync(data);
  }
  sync(race);
  function transmit() {
    if (!targets.length || document.hidden || !started) return;
    if (!peers.transmit(sample)) void relay.tick(65);
  }
  const timer = setInterval(transmit, 33);
  const lastStatus = ["", ""];
  return {
    remote,
    sync,
    press(action: Action | null) {
      local.press(action);
      if (remote) transmit();
    },
    feedback() {
      state.players.forEach((p, i) => {
        if (keyboard[i]) return;
        const status =
          state.phase + (p.action ?? "") + (p.stun > 0) + (p.counterWindow > 0);
        if (lastStatus[i] === status) return;
        lastStatus[i] = status;
        phones?.feedback(i);
      });
    },
    move: local.move,
    directions: () =>
      pads.map((p, i) =>
        direction(
          (keyboard[i] && screens[i] === screen ? local.sample() : p).steer,
        ),
      ),
    tick() {
      started = true;
      // Results and votes travel independently of the live pad heartbeats.
      if (state.phase === "winner") return (waiting = "");
      const missing = targets.find(
        (target) => performance.now() - (seen.get(target) ?? -Infinity) >= 1200,
      );
      const reason = missing ? "Waiting for screen " + missing : "";
      if (remote) return reason || waiting;
      const phone = linked.indexOf(false);
      const paused =
        reason || (phone < 0 ? "" : "Waiting for phone " + (phone + 1));
      // The first heartbeat after a host reload can still carry a released
      // strike from before the pause. Consume its sequence before restarting.
      if (waiting && !paused) {
        pads.forEach((p, i) => decode[i](p.steer, false));
      }
      waiting = paused;
      return waiting;
    },
    inputs(): (Action | null)[] {
      return pads.map((p, i) => {
        const v = keyboard[i] && screens[i] === screen ? local.sample() : p;
        return decode[i](v.steer, v.gas);
      });
    },
    dispose() {
      window.removeEventListener("pagehide", save);
      clearInterval(timer);
      phones?.dispose();
      peers.dispose();
      relay.dispose();
    },
  };
}
