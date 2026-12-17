import { teams, type Avatar, type Game } from "../../app/profile/guest";

export type Seat = { id: string; name: string; color: string; ready?: boolean; bot?: Avatar };
export type Lobby = { id: string; game: Game; capacity: number; players: Seat[] };
export function validGame(value: unknown): value is Game {
  return typeof value === "string" && Object.hasOwn(teams, value);
}
