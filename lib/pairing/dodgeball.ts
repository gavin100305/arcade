import { avatarName, teams } from "../../app/profile/guest";
import type { Difficulty } from "../../app/track/opponents";
import type { Seat, Team } from "./lobby";

export function cpuDifficulty(value: unknown): Difficulty | undefined {
  if (value === "Rookie" || value === "Pro" || value === "Champion") return value;
}

// Build the same proposed pairs on the host and in the atomic start operation.
// Existing players never move. Extra seats are appended to keep relay indices stable.
export function courtReserves(players: readonly Seat[]) {
  if (players.length < 2 || players.length >= 4 || players.some(p => p.cpu)) return [];
  const gold = players.filter(p => p.team === "Gold").length;
  const crimson = players.length - gold;
  if (gold > 2 || crimson > 2) return [];
  const picks = teams.Dodgeball.filter(bot => !players.some(p => p.bot === bot));
  return picks.slice(0, 4 - players.length).map((bot, index) => ({
    bot, name: "CPU " + avatarName(bot),
    team: (index < 2 - gold ? "Gold" : "Crimson") as Team,
  }));
}

// Preview-only IDs never become controller or relay credentials.
export function previewCourt(players: Seat[]): Seat[] {
  return [...players, ...courtReserves(players).map(p => ({
    ...p, id: "preview-" + p.bot, color: "", cpu: true,
  }))];
}
