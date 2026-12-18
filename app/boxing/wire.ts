import { actions, type Action } from "./combat";
import type { Match } from "./rules";
import { pad } from "../couch/shared";

// Keep the most recent press in every heartbeat, even after release. The
// sequence changes only on a new press so relay coalescing preserves taps.
export function encoder() {
  let code = 0,
    held = false;
  return {
    press(a: Action | null) {
      if (a)
        code = ((Math.floor(code / 8) + 1) % 128) * 8 + actions.indexOf(a) + 1;
      held = !!a;
    },
    sample: () => ({ ...pad(), steer: code / 1024, gas: held }),
  };
}
export function decoder() {
  let previous = 0;
  return (value: number, held: boolean) => {
    const code = Math.round(value * 1024),
      fresh = previous !== code;
    previous = code;
    return held || fresh ? (actions[(code % 8) - 1] ?? null) : null;
  };
}
export type Packet = {
  boxing: Match;
  waiting: string;
  seq: number;
  epoch: number;
};
export function validBout(data: unknown): data is Packet {
  if (!data || typeof data !== "object") return false;
  const { boxing: m, seq, waiting, epoch } = data as Packet;
  return (
    !!m &&
    typeof waiting === "string" &&
    waiting.length <= 80 &&
    Number.isSafeInteger(epoch) &&
    Number.isSafeInteger(seq) &&
    ["intro", "fight", "count", "break", "winner"].includes(m.phase) &&
    [m.age, m.seconds, m.round].every(Number.isFinite) &&
    [0, 1].includes(m.down) &&
    [-1, 0, 1].includes(m.winner) &&
    Array.isArray(m.points) &&
    m.points.length === 2 &&
    m.points.every(Number.isFinite) &&
    Array.isArray(m.players) &&
    m.players.length === 2 &&
    m.players.every(
      (p) =>
        p &&
        (p.action === null || actions.includes(p.action)) &&
        [p.energy, p.stun, p.hp, p.downs, p.elapsed, p.chain, p.combo].every(
          Number.isFinite,
        ),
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
