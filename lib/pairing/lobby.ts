import { avatars, faces, games, teams, validName, type Avatar, type Game } from "../../app/profile/guest";

export type Identity = { favourites?: Partial<Record<Game, Avatar>>; avatar: Avatar; expression: typeof faces[number] };
export type Host = Identity & { name: string };
export function identity(data: unknown): Identity | undefined {
  if (!data || typeof data !== "object" || !("avatar" in data)) return;
  const avatar = avatars.find(id => id === data.avatar);
  const expression = faces.find(face => "expression" in data && face === data.expression) ?? "Calm";
  if (!avatar) return;
  const raw = "favourites" in data ? data.favourites : null;
  const favourites: Identity["favourites"] = {};
  if (raw && typeof raw === "object") {
    for (const game of games) {
      const pick = teams[game].find(id => id === Reflect.get(raw, game));
      if (pick) favourites[game] = pick;
    }
  }
  return { avatar, expression, ...(Object.keys(favourites).length && { favourites }) };
}
export function hostProfile(data: unknown): Host {
  const name = data && typeof data === "object" && "username" in data && typeof data.username === "string" && validName(data.username)
    ? data.username.trim() : "Player one";
  return { name, ...(identity(data) ?? {avatar: "wave", expression: "Calm"}) };
}
export const teamNames = ["Gold", "Crimson"] as const;
export type Team = (typeof teamNames)[number];
export type Seat = { keyboard?: boolean; cpu?: boolean; seat?: "host" | "laptop" | "guest"; paired?: boolean; profile?: Identity; wave?: number; screen?: number; id: string; name: string; color: string; team?: Team; ready?: boolean; bot?: Avatar };
export const modes = ["Couch", "Online", "Hybrid"] as const;
export type Mode = typeof modes[number];
export type Signal = { nonce:string; sdp:string };
export const trackNames = { keys: "Sunburst Keys", kitsune: "Kitsune Pass", canyon: "Ember Canyon", city: "Meridian City" } as const;
export const raceModes = { day: "Day", night: "Night", rain: "Rain" } as const;
export type RaceMode = keyof typeof raceModes;
export function validRaceMode(value: unknown): value is RaceMode {
  return typeof value === "string" && Object.hasOwn(raceModes, value);
}
export type TrackId = keyof typeof trackNames;
export function validTrack(value: unknown): value is TrackId {
  return typeof value === "string" && Object.hasOwn(trackNames, value);
}
export type SoloGame = "Penalties" | "Racing" | "Boxing" | "Dodgeball";
export const boutLengths = [1, 3, 5, 7, 9] as const;
export type BoutLength = typeof boutLengths[number];
export type Race = {boxingRounds?: BoutLength; cpuLevel?:import("../../app/track/opponents").Difficulty; shootout?:import("../../app/penalties/kick").Shootout; short?:boolean; solo?: boolean; votes?:string[]; track?: TrackId; weather?: RaceMode; id:string; laps?: number; offers?:Record<string,Signal>; answer?:Signal; localAnswer?:Signal };
export type TVSettings = { level: NonNullable<Race["cpuLevel"]> };
export type Lobby = { tv?: TVSettings; boxingRounds?: BoutLength; expiresAt?: number; solo?: boolean; track?: TrackId; weather?: RaceMode; laps?: number; race?: Race; host: Host; screens: number[]; mode: Mode; id: string; game: Game | null; seatPairing?: boolean; mixedTeams?: boolean; capacity: number; players: Seat[] };
export function validGame(value: unknown): value is Game {
  return typeof value === "string" && Object.hasOwn(teams, value);
}
