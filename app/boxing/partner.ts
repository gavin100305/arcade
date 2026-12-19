import { moves, contactTime, linkTime, type Action } from "./combat";
import { relative, still, type Direction } from "./footwork";
import type { Match } from "./rules";

export const levels = ["Rookie", "Pro", "Champion"] as const;
export type Level = (typeof levels)[number];
const plans = {
  Rookie: {
    reaction: 0.34,
    interval: 0.3,
    aggression: 0.48,
    defence: 0.22,
    chain: 0.16,
  },
  Pro: {
    reaction: 0.19,
    interval: 0.145,
    aggression: 0.55,
    defence: 0.57,
    chain: 0.62,
  },
  Champion: {
    reaction: 0.105,
    interval: 0.085,
    aggression: 0.71,
    defence: 0.82,
    chain: 0.9,
  },
};

// Think at human intervals. Only the visible windup can trigger a defence,
// and the same stamina, movement and strike rules apply on both sides.
export function partner(level: Level, random = Math.random) {
  const plan = plans[level];
  let next = 0,
    guardUntil = 0,
    turnAt = 0,
    flank = 1,
    rest = false;
  let direction: Direction = still;
  return (m: Match): { action: Action | null; direction: Direction } => {
    if (m.phase !== "fight") {
      next = turnAt = guardUntil = 0;
      rest = false;
      direction = still;
      return { action: null, direction };
    }
    const [rival, bot] = m.players;
    const now = m.age;
    if (!next) next = plan.reaction;
    if (now < next)
      return { action: now < guardUntil ? "Block" : null, direction };
    next = now + plan.interval * (0.8 + random() * 0.4);
    if (now >= turnAt) {
      turnAt = now + 1 + random() * 1.4;
      flank = random() < 0.5 ? 1 : -1;
    }
    const { x, z, d } = relative(bot, rival);
    const cornered = Math.max(Math.abs(bot.x), Math.abs(bot.z)) > 3.4;
    rest = bot.energy < (rest && d > 2.2 && !cornered ? 48 : 14);
    const advance = rest
      ? d < 2.75
        ? -0.85
        : 0
      : d > 2.04
        ? 1
        : d > 1.8
          ? 0.45
          : 0;
    const lateral = flank * (d > 2.5 ? 0.15 : rest ? 0.6 : 0.34);
    direction = { x: x * advance - z * lateral, z: z * advance + x * lateral };
    function decide(): Action | null {
      if (bot.stun > 0.095 || rest) return null;
      if (bot.action && bot.action !== "Block") {
        if (
          !bot.connected ||
          bot.elapsed < linkTime(bot.action) - 0.075 ||
          random() > plan.chain
        )
          return null;
        if (bot.action === "Jab") return d > moves.Cross[4] ? "Kick" : "Cross";
        if (bot.action === "Cross" && d < 2.06 && rival.energy < 12)
          return "Uppercut";
        if (bot.action === "Uppercut" && d < 2.1 && bot.energy >= 33)
          return "Slam";
        return null;
      }
      if (bot.counterWindow && d <= moves.Jab[4]) {
        guardUntil = 0;
        return d < 2.15 && bot.energy >= 24 ? "Cross" : "Jab";
      }
      if (now < guardUntil) return "Block";
      if (level === "Champion" && bot.combo > 0 && d < 2.2 && rival.energy > 12)
        return "Jab";
      // Cover the expected follow-up after taking a hit. A player can
      // punish this habit by waiting out the guard or draining stamina.
      if (
        rival.combo &&
        rival.chain > 0.65 &&
        d < 2.35 &&
        random() < plan.defence
      ) {
        guardUntil = now + 0.38;
        return "Block";
      }
      if (bot.stun) return null;
      const attack = rival.action;
      if (
        attack &&
        moves[attack][2] &&
        rival.elapsed >= plan.reaction &&
        rival.elapsed < contactTime(attack) &&
        d < 2.45 &&
        random() < plan.defence
      ) {
        if (moves[attack][2] >= 21 && random() < 0.55) return "Dodge";
        guardUntil = now + 0.32;
        return "Block";
      }
      if (d > 2.4 || attack === "Dodge" || random() > plan.aggression)
        return null;
      if (d > moves.Jab[4]) return bot.energy > 42 ? "Kick" : null;
      if (attack === "Block" && rival.energy > 32 && random() < 0.8)
        return null;
      if (bot.energy < 28) return "Jab";
      if (rival.energy < 12 || rival.hp <= 9) return "Jab";
      if (d < 2.05 && rival.stun) return "Cross";
      if (d < 2 && random() < 0.24) return "Uppercut";
      return random() < 0.68 ? "Jab" : "Cross";
    }
    return { action: decide(), direction };
  };
}
