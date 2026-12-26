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
// Recovery included. Contact is scheduled on the same 60 Hz clock as the rig.
// Duration, stamina, impact force, contact tick, reach, hit stun.
export const moves = {
  Jab: [0.35, 9, 9, 6, 2.15, 0.17],
  Cross: [0.47, 15, 15, 9, 2.25, 0.19],
  Uppercut: [0.59, 21, 21, 12, 2.07, 0.24],
  Block: [0.4, 0, 0, 0, 0, 0],
  Dodge: [0.43, 14, 0, 0, 0, 0],
  Kick: [0.7, 24, 23, 17, 2.46, 0.25],
  Slam: [0.85, 33, 32, 23, 2.11, 0.32],
} as const;
// Preserve the force that drives guard pressure, knockback and CPU reads.
// A full four-hit sequence takes less than half a fresh health bar.
export function healthLoss(force: number, combo: number, counter: boolean) {
  return Math.round(force * 0.46) + (counter ? 2 : 0) + Math.min(3, combo - 1);
}

export const contactTime = (a: Action) => moves[a][3] / 60;
export const linkTime = (a: Action) =>
  contactTime(a) + (a === "Jab" ? 0.11 : 0.15);
export function punchHand(a: Action) {
  return a === "Jab" || a === "Uppercut" ? 1 : a === "Cross" ? -1 : 0;
}
// A straight travels along its launch line. A sidestep can take the head
// outside that corridor while an advancing opponent can walk into it.
export function inLine(aim: number, dx: number, dz: number, move: Action) {
  const depth = dx * Math.sin(aim) + dz * Math.cos(aim);
  const across = dx * Math.cos(aim) - dz * Math.sin(aim);
  return (
    depth > 0 &&
    Math.hypot(dx, dz) <= moves[move][4] &&
    Math.abs(across) <= (move === "Kick" || move === "Slam" ? 0.75 : 0.48)
  );
}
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
  fresh: boolean[] = [],
) {
  advance(m, dt);
  if (m.phase !== "fight") {
    for (const p of m.players) {
      p.vx = p.vz = 0;
      p.held = null;
      // Play out the decisive swing on the simulation clock, even if
      // rendering missed its contact tick. No fresh attacks during a count.
      if (m.phase === "count" && p.action && p.connected &&
          p.elapsed + dt < moves[p.action][0]) {
        p.elapsed += dt;
        continue;
      }
      p.action = null;
      p.hand = p.fatigue = 0;
      p.queued = null;
      p.buffer = 0;
      p.stun = m.phase === "count" ? Math.max(0, p.stun - dt) : 0;
      p.combo = 0;
      p.chain = 0;
      p.blocked = p.connected = p.countering = false;
      p.counterWindow = 0;
    }
    return;
  }
  footwork(m, directions, dt);
  const impacts: {
    side: number;
    at: number;
    force: number;
    move: Action;
    counter: boolean;
  }[] = [];
  m.players.forEach((p, i) => {
    p.counterWindow = Math.max(0, p.counterWindow - dt);
    p.stun = Math.max(0, p.stun - dt);
    p.chain = Math.max(0, p.chain - dt);
    if (!p.chain) p.combo = 0;
    p.buffer = Math.max(0, p.buffer - dt);
    if (!p.buffer) p.queued = null;
    p.fatigue = Math.max(0, p.fatigue - dt);
    // A simultaneous exchange keeps both gloves extended through impact,
    // then returns both fighters to hit stun without opening a combo link.
    if (
      p.action &&
      p.connected &&
      p.stun &&
      p.elapsed >= contactTime(p.action) + 0.06
    )
      p.action = null;
    const held = inputs[i] ?? null;
    // Returning to an already held guard must not cancel a punch buffered
    // during recovery. An explicit new Block press can still cancel it.
    const restoringGuard = held === "Block" && fresh[i] === false;
    let input = restoringGuard ? (p.queued ?? held) : (held ?? p.queued);
    // Repeated heartbeats keep a held attack live but must not queue an
    // extra punch after release. A new tap can buffer one follow-up.
    if (held && !restoringGuard && (fresh[i] || held !== p.held)) {
      p.queued = held === "Block" ? null : held;
      p.buffer = p.action && links(p.action, held)
        ? Math.max(0.14, linkTime(p.action) - p.elapsed + 0.045)
        : 0.14;
    }
    p.held = held;
    const hand = input && punchHand(input);
    const extra = hand && hand === p.hand && p.fatigue > 0 ? 4 : 0;
    let cost = input ? moves[input][1] + extra : 0;
    if (restoringGuard && p.energy < cost) {
      input = "Block";
      cost = 0;
    }
    if (
      p.action &&
      p.connected &&
      !p.stun &&
      input &&
      links(p.action, input) &&
      p.elapsed >= linkTime(p.action) &&
      p.energy >= cost
    )
      p.action = null;
    if (p.action === "Block" && input !== "Block") p.action = null;
    if (!p.action && !p.stun && input && p.energy >= cost && p.energy > 0) {
      p.queued = null;
      p.action = input;
      p.connected = p.blocked = false;
      p.countering = false;
      if (moves[input][2]) {
        const opponent = m.players[1 - i];
        p.aim = Math.atan2(opponent.x - p.x, opponent.z - p.z);
        p.hand = hand || 0;
        p.fatigue = 0.75;
        m.stats[i].thrown++;
        p.countering = p.counterWindow > 0;
        p.counterWindow = 0;
      }
      p.elapsed = 0;
      p.energy -= cost;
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
    const [len, , force] = moves[p.action];
    const contact = contactTime(p.action);
    if (
      force &&
      p.elapsed < contact - 1e-8 &&
      p.elapsed + dt >= contact - 1e-8
    )
      impacts.push({
        side: i,
        counter: p.countering,
        at: contact - p.elapsed,
        force,
        move: p.action,
      });
    p.elapsed += dt;
    if (p.elapsed + 1e-8 >= len) p.action = null;
  });
  // Resolve strikes by time of contact. Exact ties trade, and a simultaneous
  // knockout replays the round without awarding a point.
  impacts.sort((a, b) => a.at - b.at);
  let hits = 0;
  for (const { side: i, at, force, move, counter } of impacts) {
    const p = m.players[i],
      target = m.players[1 - i];
    if (relative(p, target).d > moves[move][4]) continue;
    if (!p.action && at - impacts[0].at > 1e-8) continue;
    const defenceAge = target.elapsed - (dt - at);
    if (
      target.action === "Dodge" &&
      defenceAge >= 0.025 &&
      defenceAge <= 0.26
    ) {
      target.counterWindow = 0.75;
      continue;
    }
    if (!inLine(p.aim, target.x - p.x, target.z - p.z, move)) continue;
    if (target.action === "Block") {
      target.energy = Math.max(0, target.energy - force);
      if (target.energy > 0) {
        p.blocked = true;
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
      target.hp - healthLoss(force, p.combo, counter),
    );
    hits++;
    target.action = null;
    target.counterWindow = 0;
    target.stun = moves[move][5];
    // A planted cross carries more momentum than a retreating jab. Keep
    // knockback short enough to follow a jab with a cross at opening range.
    const toward = relative(p, target);
    const drive = Math.max(-1, Math.min(1, p.vx * toward.x + p.vz * toward.z));
    pushAway(target, p, (force * 0.09 + 0.18) * (1 + drive * 0.22));
  }
  if (hits === 2)
    for (const hit of impacts) m.players[hit.side].action = hit.move;
  if (impacts.length) {
    for (const p of m.players) if (p.stun) p.combo = 0;
    if (m.players.every((p) => !p.hp)) award(m, -1);
    else if (!m.players[0].hp || !m.players[1].hp)
      knockdown(m, m.players[0].hp ? 1 : 0);
  }
}
// Keep a press even when pointerup arrives before the next simulation tick.
export function latch() {
  let held: Action | null = null,
    tap: Action | null = null,
    fresh = false;
  return {
    press(a: Action | null, resume = false) {
      held = a;
      if (a && !resume) tap = a;
    },
    get fresh() {
      return fresh;
    },
    read() {
      fresh = tap !== null;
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
