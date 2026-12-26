import { still, type Direction } from "./footwork";
import { actions, contactTime, moves, type Action } from "./combat";
import { formats, match, type Match } from "./rules";
import { pad } from "../couch/shared";

const frameScale = 67108864;
const pressMask = 1023;

// Keep the most recent press in every heartbeat, even after release. The
// sequence changes only on a new press so relay coalescing preserves taps.
export function encoder() {
  // Two signed 8-bit axes above the 10-bit strike counter. Fractions of a
  // power of two survive both direct and JSON relay transports exactly.
  let heading = 0;
  const axis = (v: number) =>
    Math.round(Math.min(1, Math.max(-1, v)) * 127) & 255;
  let code = 0,
    prior = 0,
    held = false,
    guarding = false;
  return {
    press(a: Action | null, resume = false) {
      // Restoring a held guard is not a new press. Keep the strike sequence
      // intact until the host samples it, even if the release got there first.
      guarding = resume && a === "Block";
      if (guarding) {
        held = false;
        return;
      }
      if (a) {
        prior = code % 8;
        code = ((Math.floor(code / 8) + 1) % 128) * 8 + actions.indexOf(a) + 1;
      }
      held = !!a;
    },
    move({ x, z }: Direction) {
      heading = axis(x) + axis(z) * 256;
    },
    sample: () => ({
      ...pad(),
      // Keep one prior press below the rounding boundary of the old frame.
      // Old receivers still decode the same heading and latest press.
      steer: (heading * 1024 + code + prior / 16) / frameScale,
      gas: held,
      brake: guarding,
    }),
  };
}
// Neutralize a stale control without erasing the sequence number. Otherwise
// a heartbeat repeating a released punch after a brief gap fires it again.
export function releaseInput(input: ReturnType<typeof pad>) {
  const steer = (Math.round(input.steer * frameScale) & pressMask) / frameScale;
  Object.assign(input, pad(), { steer });
}
export function direction(value: number): Direction {
  const heading = Math.round(value * frameScale) >> 10;
  if (!heading) return still;
  const axis = (n: number) => ((n << 24) >> 24) / 127;
  return { x: axis(heading), z: axis(heading >> 8) };
}
export function decoder(mark?: (fresh: boolean) => void) {
  let previous = 0;
  return (value: number, held: boolean, guarding = false, baseline = false) => {
    const raw = value * frameScale;
    const rounded = Math.round(raw);
    const code = rounded & pressMask;
    const prior = Math.round((raw - rounded) * 16);
    const gap = ((code >> 3) - (previous >> 3) + 128) % 128;
    // If exactly one press was coalesced, deliver it on this tick. Leave
    // the newest one unread so it gets its own simulation tick.
    if (!baseline && code && gap === 2 && prior > 0 && prior <= 7) {
      previous = (((code >> 3) + 127) % 128) * 8 + prior;
      mark?.(true);
      return actions[prior - 1];
    }
    const fresh = previous !== code;
    previous = code;
    mark?.(fresh);
    if (guarding && !fresh) return "Block";
    return held || fresh ? (actions[(code % 8) - 1] ?? null) : null;
  };
}
// Resolve seat ownership once. A local keyboard has its own encoder, so its
// baseline must come from that encoder rather than an empty network pad.
export function boutInputs(
  sources: (() => Pick<ReturnType<typeof pad>, "steer" | "gas" | "brake">)[],
) {
  const fresh = sources.map(() => false);
  const decoders = sources.map((_, i) =>
    decoder((next) => {
      fresh[i] = next;
    }),
  );
  return {
    fresh,
    baseline: () =>
      sources.forEach((read, i) => decoders[i](read().steer, false, false, true)),
    directions: () => sources.map((read) => direction(read().steer)),
    inputs: () =>
      sources.map((read, i) => {
        const { steer, gas, brake } = read();
        return decoders[i](steer, gas, brake);
      }),
  };
}
export type Packet = {
  boxing: Match;
  waiting: string;
  seq: number;
  epoch: number;
};
// Preserve which side of contact a saved strike is on when migrating
// from the old duration-based schedule to tick-based strikes.
function upgradeElapsed(move: Action, t: number) {
  const duration = {
    Jab: 0.42,
    Cross: 0.58,
    Uppercut: 0.72,
    Kick: 0.78,
    Slam: 1,
    Block: 0.4,
    Dodge: 0.58,
  }[move];
  const contact = contactTime(move);
  if (!contact) return (t * moves[move][0]) / duration;
  const old = duration * (move === "Kick" || move === "Slam" ? 0.5 : 0.38);
  return t < old
    ? Math.min((t / old) * contact, contact - 1 / 60)
    : contact + ((t - old) / (duration - old)) * (moves[move][0] - contact);
}
// Both the relay and host restore must accept snapshots from a rolling
// deployment. Supply only absent fields. Explicit invalid values still fail.
export function readBout(data: unknown): Packet | null {
  if (!data || typeof data !== "object") return null;
  const { boxing } = data as Packet;
  if (!Array.isArray(boxing?.players) || boxing.players.length !== 2)
    return null;
  let packet: unknown = data;
  if (
    boxing.bestOf === undefined ||
    boxing.stats === undefined ||
    boxing.players.some(
      (p) =>
        p &&
        (p.aim === undefined ||
          p.blocked === undefined ||
          p.held === undefined ||
          p.hand === undefined ||
          p.fatigue === undefined ||
          p.connected === undefined ||
          p.counterWindow === undefined ||
          p.countering === undefined),
    )
  ) {
    packet = {
      ...data,
      boxing: {
        ...boxing,
        bestOf: boxing.bestOf === undefined ? 3 : boxing.bestOf,
        stats: boxing.stats === undefined ? match().stats : boxing.stats,
        players: boxing.players.map((p, i) =>
          Object.assign(
            {
              aim: p?.action
                ? Math.atan2(
                    boxing.players[1 - i]?.x - p.x,
                    boxing.players[1 - i]?.z - p.z,
                  )
                : 0,
              held: null,
              hand: 0,
              fatigue: 0,
              connected: false,
              blocked: false,
              countering: false,
              counterWindow: 0,
            },
            p,
            p?.aim === undefined &&
              p?.action &&
              actions.includes(p.action) &&
              Number.isFinite(p.elapsed)
              ? { elapsed: upgradeElapsed(p.action, p.elapsed) }
              : {},
          ),
        ),
      },
    };
  }
  return isPacket(packet) ? packet : null;
}
export function validBout(data: unknown) {
  return readBout(data) !== null;
}
function isPacket(data: unknown): data is Packet {
  if (!data || typeof data !== "object") return false;
  const { boxing: m, seq, waiting, epoch } = data as Packet;
  return (
    !!m &&
    typeof waiting === "string" &&
    waiting.length <= 80 &&
    Number.isSafeInteger(epoch) &&
    Number.isSafeInteger(seq) &&
    [
      "walkout",
      "replay",
      "intro",
      "fight",
      "count",
      "break",
      "winner",
    ].includes(m.phase) &&
    [m.age, m.seconds, m.round].every(Number.isFinite) &&
    formats.includes(m.bestOf) &&
    Number.isInteger(m.round) && m.round >= 1 && m.round <= m.bestOf &&
    [0, 1].includes(m.down) &&
    [-1, 0, 1].includes(m.winner) &&
    Array.isArray(m.stats) &&
    m.stats.length === 2 &&
    m.stats.every(
      (s) =>
        s &&
        [s.thrown, s.landed, s.blocks, s.downs, s.counters, s.best].every(
          Number.isSafeInteger,
        ),
    ) &&
    Array.isArray(m.points) &&
    m.points.length === 2 &&
    m.points.every(Number.isFinite) &&
    Array.isArray(m.players) &&
    m.players.length === 2 &&
    m.players.every(
      (p) =>
        p &&
        typeof p.connected === "boolean" &&
        typeof p.blocked === "boolean" &&
        typeof p.countering === "boolean" &&
        Number.isFinite(p.counterWindow) &&
        (p.action === null || actions.includes(p.action)) &&
        (p.held === null || actions.includes(p.held)) &&
        [-1, 0, 1].includes(p.hand) &&
        Number.isFinite(p.aim) &&
        Number.isFinite(p.fatigue) &&
        [
          p.x,
          p.z,
          p.vx,
          p.vz,
          p.travel,
          p.slip,
          p.energy,
          p.stun,
          p.hp,
          p.downs,
          p.elapsed,
          p.chain,
          p.combo,
        ].every(Number.isFinite),
    ) &&
    JSON.stringify(data).length < 2000
  );
}

export function ordering() {
  let epoch = -1,
    seq = -1;
  return (packet: Packet) => {
    if (packet.epoch < epoch || (packet.epoch === epoch && packet.seq <= seq))
      return false;
    epoch = packet.epoch;
    seq = packet.seq;
    return true;
  };
}
