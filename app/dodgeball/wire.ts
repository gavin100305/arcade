import type { Input, Rally } from "./rally";
import type { Seat } from "@/lib/pairing/lobby";
import { pad } from "../couch/shared";

// Preserve the established normalized steering envelope. Use exact binary
// fractions so JSON round trips all 52 bits, including recent edge history.
const scale = 2 ** 52;
const actions = ["fire", "catch", "defend", "cancel", "pass"] as const;
const axis = (x: number) => Math.round((1 + Math.max(-1, Math.min(1, x))) * 15);
export function encoder(previous = 0) {
  const bits = Math.round(previous * scale);
  let sequence = Math.floor(bits / 2 ** 35) % 64,
    history = 0,
    release = 15,
    stamp = Math.floor(bits / 2 ** 41) % 1024;
  return (u: Input) => {
    if (u.fire) release = axis(u.aim);
    for (let i = 0; i < 6; i++)
      if (i === 5 ? u.target === -2 : u[actions[i]]) {
        sequence = (sequence + 1) % 64;
        history = (history * 8 + i + 1) % 512;
      }
    const control =
      axis(u.x) +
      32 * axis(u.z) +
      1024 * axis(u.aim) +
      32768 * u.style +
      131072 * (1 + Math.max(-1, u.target)) +
      1048576 * Number(u.charge);
    stamp = (stamp + 1) % 1024;
    return {
      ...pad(),
      steer:
        (2 ** 51 + stamp * 2 ** 41 + sequence * 2 ** 35 + release * 2 ** 30 + history * 2 ** 21 + control) /
        scale,
    };
  };
}
export function decoder() {
  let last = -1,
    seen = -1;
  const pending: { key: number; aim: number }[] = [];
  function sample(value: number, reset = false): Input {
    const bits = Math.round(value * scale),
      stamp = Math.floor(bits / 2 ** 41) % 1024;
    const seq = Math.floor(bits / 2 ** 35) % 64;
    const idle = {
      x: 0,
      z: 0,
      aim: 0,
      style: 0,
      target: -1,
      charge: false,
      fire: false,
      catch: false,
      defend: false,
      pass: false,
      cancel: false,
    };
    if (reset) {
      // A heartbeat timeout emits a zero pad, not a new controller sequence.
      if (bits >= 2 ** 51) {
        seen = seq;
        last = stamp;
      }
      pending.length = 0;
      return idle;
    }
    if (bits < 2 ** 51) {
      pending.length = 0;
      return idle;
    }
    if (last >= 0 && (stamp - last + 1024) % 1024 > 512) return idle;
    last = stamp;
    let count = seen < 0 ? Math.min(seq, 3) : (seq - seen + 64) % 64;
    if (count > 31) return idle;
    for (count = Math.min(3, count); count > 0; count--)
      pending.push({
        key: Math.floor(bits / 2 ** (21 + 3 * (count - 1))) % 8,
        aim: ((Math.floor(bits / 2 ** 30) % 32) - 15) / 15,
      });
    seen = seq;
    const u = {
      ...idle,
      x: ((bits % 32) - 15) / 15,
      z: ((Math.floor(bits / 32) % 32) - 15) / 15,
      aim: ((Math.floor(bits / 1024) % 32) - 15) / 15,
      style: Math.floor(bits / 32768) % 4,
      target: (Math.floor(bits / 131072) % 8) - 1,
      charge: !!(bits & 1048576),
    };
    const edge = pending.shift(),
      key = edge?.key;
    if (edge?.key === 1) u.aim = edge.aim;
    if (key === 6) u.target = -2;
    else if (key && key <= 5) u[actions[key - 1]] = true;
    return u;
  }
  // Save only the accepted cursor. Never replay the held state or queued actions.
  return Object.assign(sample, {
    cursor: () => (seen < 0 ? 0 : (2 ** 51 + last * 2 ** 41 + seen * 2 ** 35) / scale),
  });
}
// Simulation is grouped by team. Relay indices always follow the unmodified roster.
export function lineup(players: Seat[]) {
  return players
    .map((p, i) => ({ p, i, team: p.team ?? (i % 2 ? "Crimson" : "Gold") }))
    .sort((a, b) => Number(a.team === "Crimson") - Number(b.team === "Crimson"));
}
export type Frame = { court: 1; state: Rally; waiting: string; epoch: number; seq: number };
function finite(...xs: unknown[]) {
  return xs.every(Number.isFinite);
}
export function validCourt(value: unknown): value is Frame {
  const f = value as Frame,
    s = f?.state;
  return (
    f?.court === 1 &&
    Number.isSafeInteger(f.epoch) &&
    Number.isSafeInteger(f.seq) &&
    typeof f.waiting === "string" &&
    !!s &&
    Number.isSafeInteger(s.tick) &&
    ["intro", "ready", "play", "break", "finished"].includes(s.phase) &&
    finite(s.age, s.remaining, s.round, s.winner) &&
    [s.score, s.baseline].every((a) => Array.isArray(a) && a.length === 2 && a.every(Number.isFinite)) &&
    typeof s.event === "string" &&
    finite(s.serial, s.at) &&
    typeof s.sudden === "boolean" &&
    Array.isArray(s.players) &&
    s.players.length === 4 &&
    s.players.every(
      (p, i) =>
        p &&
        p.i === i &&
        typeof p.out === "boolean" &&
        typeof p.action === "string" &&
        Number.isInteger(p.target) &&
        p.target >= 0 &&
        p.target < 4 &&
        finite(
          p.jump,
          p.x,
          p.z,
          p.yaw,
          p.vx,
          p.vz,
          p.safe,
          p.left,
          p.recovery,
          p.power,
          p.aim,
          p.style,
          p.stride,
          p.hits,
          p.catches,
          p.saves,
          p.shots,
        ),
    ) &&
    Array.isArray(s.balls) &&
    s.balls.length === 2 &&
    s.balls.every(
      (b, i) =>
        b &&
        b.id === i &&
        [b.owner, b.from].every((x) => Number.isInteger(x) && x >= -1 && x < 4) &&
        Number.isInteger(b.passTo) &&
        b.passTo >= -1 &&
        b.passTo < 4 &&
        finite(b.released, b.passTicks, b.x, b.y, b.z, b.vx, b.vy, b.vz, b.spin, b.dead, b.lock, b.deadline),
    ) &&
    JSON.stringify(value).length < 3700
  );
}
export function validKeys(value: unknown): value is { keys: 1; words: number[]; epoch: number; seq: number } {
  const f = value as { keys: number; words: number[]; seq: number; epoch: number };
  return (
    f?.keys === 1 &&
    Number.isSafeInteger(f.epoch) &&
    Number.isSafeInteger(f.seq) &&
    Array.isArray(f.words) &&
    f.words.length === 4 &&
    f.words.every((n) => Number.isFinite(n) && n >= 0 && n < 1)
  );
}
