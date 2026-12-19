import {
  evade,
  footwork,
  relative,
  pushAway,
  type Direction,
} from "./footwork";
import { award, advance, knockdown, type Match } from "./rules";

export const actions = [
  "Jab",
  "Cross",
  "Uppercut",
  "Block",
  "Dodge",
  "Kick",
  "Slam",
] as const;
export type Action = (typeof actions)[number];
export const keys = ["j", "k", "l", "f", "d", "u", "i"];
// Duration, stamina cost and base damage. Contact matches the rig's strike pose.
export const moves = {
  Jab: [0.42, 9, 9],
  Cross: [0.58, 15, 15],
  Uppercut: [0.72, 21, 21],
  Block: [0.4, 0, 0],
  Dodge: [0.58, 14, 0],
  Kick: [0.78, 24, 23],
  Slam: [1, 33, 32],
} as const;
// Only a clean hit lets a fighter shorten recovery into a complementary strike.
export function links(from: Action, to: Action) {
  return (
    (from === "Jab" && (to === "Cross" || to === "Kick")) ||
    (from === "Cross" && to === "Uppercut") ||
    (from === "Uppercut" && to === "Slam")
  );
}
export function combat(
  m: Match,
  inputs: (Action | null)[],
  dt: number,
  directions: Direction[] = [],
) {
  advance(m, dt);
  if (m.phase !== "fight") {
    for (const p of m.players) {
      p.vx = p.vz = 0;
      p.action = null;
      p.queued = null;
      p.buffer = 0;
      p.stun = 0;
      p.combo = 0;
      p.chain = 0;
      p.connected = p.countering = false;
      p.counterWindow = 0;
    }
    return;
  }
  footwork(m, directions, dt);
  const impacts: {
    side: number;
    at: number;
    damage: number;
    range: number;
    counter: boolean;
  }[] = [];
  m.players.forEach((p, i) => {
    p.counterWindow = Math.max(0, p.counterWindow - dt);
    p.stun = Math.max(0, p.stun - dt);
    p.chain = Math.max(0, p.chain - dt);
    if (!p.chain) p.combo = 0;
    p.buffer = Math.max(0, p.buffer - dt);
    if (!p.buffer) p.queued = null;
    const input = inputs[i] ?? p.queued;
    if (inputs[i]) {
      p.queued = inputs[i] === "Block" ? null : inputs[i];
      p.buffer = 0.105;
    }
    if (
      p.action &&
      p.connected &&
      input &&
      links(p.action, input) &&
      p.elapsed >= moves[p.action][0] * 0.7 &&
      p.energy >= moves[input][1]
    )
      p.action = null;
    if (p.action === "Block" && input !== "Block") p.action = null;
    if (
      !p.action &&
      !p.stun &&
      input &&
      p.energy >= moves[input][1] &&
      p.energy > 0
    ) {
      p.queued = null;
      p.action = input;
      p.connected = false;
      p.countering = false;
      if (moves[input][2]) {
        m.stats[i].thrown++;
        p.countering = p.counterWindow > 0;
        p.counterWindow = 0;
      }
      p.elapsed = 0;
      p.energy -= moves[input][1];
      if (input === "Dodge") evade(p, m.players[1 - i], directions[i]);
    }
    if (!p.action) {
      p.energy = Math.min(100, p.energy + dt * 24);
      return;
    }
    if (p.action === "Block") {
      p.energy = Math.max(0, p.energy - dt * 5);
      if (!p.energy) {
        p.action = null;
        p.queued = null;
        p.buffer = 0;
        p.stun = 0.4;
      }
      return;
    }
    const [len, , damage] = moves[p.action];
    const contact =
      len * (p.action === "Kick" || p.action === "Slam" ? 0.5 : 0.38);
    if (damage && p.elapsed < contact && p.elapsed + dt >= contact)
      impacts.push({
        side: i,
        counter: p.countering,
        at: contact - p.elapsed,
        damage,
        range:
          p.action === "Kick"
            ? 2.46
            : p.action === "Uppercut"
              ? 2.07
              : p.action === "Slam"
                ? 2.11
                : 2.24,
      });
    p.elapsed += dt;
    if (p.elapsed >= len) p.action = null;
  });
  // Resolve strikes by time of contact. Exact ties trade, and a simultaneous
  // knockout replays the round without awarding a point.
  impacts.sort((a, b) => a.at - b.at);
  for (const { side: i, at, damage, range, counter } of impacts) {
    const p = m.players[i],
      target = m.players[1 - i];
    if (relative(p, target).d > range) continue;
    if (!p.action && at - impacts[0].at > 1e-8) continue;
    if (target.action === "Dodge") {
      target.counterWindow = 0.75;
      continue;
    }
    if (target.action === "Block") {
      target.energy = Math.max(0, target.energy - damage);
      if (target.energy > 0) {
        m.stats[1 - i].blocks++;
        target.counterWindow = 0.42;
        pushAway(target, p, 0.65);
        continue;
      }
    }
    p.connected = true;
    p.combo++;
    if (counter) m.stats[i].counters++;
    m.stats[i].landed++;
    m.stats[i].best = Math.max(m.stats[i].best, p.combo);
    p.chain = 1.2;
    target.hp = Math.max(
      0,
      target.hp - damage - (counter ? 4 : 0) - 2 * Math.min(3, p.combo - 1),
    );
    target.action = null;
    target.counterWindow = 0;
    target.stun = 0.18;
    pushAway(target, p, damage * 0.115 + 0.34);
  }
  if (impacts.length) {
    for (const p of m.players) if (p.stun) p.combo = 0;
    if (m.players.every((p) => !p.hp)) award(m, -1);
    else if (!m.players[0].hp || !m.players[1].hp)
      knockdown(m, m.players[0].hp ? 1 : 0);
  }
}
export function sparringPartner(m: Match): Action | null {
  if (relative(m.players[0], m.players[1]).d > 2.29) return null;
  const t = m.age % 6;
  if (t < 0.62) return "Block";
  if (t < 1) return "Jab";
  if (t < 1.63) return "Cross";
  if (t > 2.25 && t < 2.65) return "Dodge";
  if (t > 3 && t < 3.68) return m.round === 1 ? "Uppercut" : "Kick";
  if (t > 4.4 && t < 4.8) return m.round === 3 ? "Slam" : "Jab";
  return null;
}

// Keep a press even when pointerup arrives before the next simulation tick.
export function latch() {
  let held: Action | null = null,
    tap: Action | null = null;
  return {
    press(a: Action | null) {
      held = a;
      if (a) tap = a;
    },
    read() {
      const next = tap ?? held;
      tap = null;
      return next;
    },
    clear() {
      held = tap = null;
    },
  };
}
export function fixedClock() {
  let rest = 0;
  return (delta: number, step: (dt: number) => void) => {
    rest += Math.min(delta, 0.25);
    while (rest >= 1 / 60) {
      step(1 / 60);
      rest -= 1 / 60;
    }
  };
}
