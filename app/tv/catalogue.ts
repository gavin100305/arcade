import type { SoloGame } from "@/lib/pairing/lobby";

export const tvGames = {
  Racing: { name:"Car Racing", image:"racing", capacity:4 },
  Boxing: { name:"Boxing", image:"boxing", capacity:2 },
  Penalties: { name:"Penalty Shootout", image:"football", capacity:2 },
  Dodgeball: { name:"Dodgeball", image:"dodgeball", capacity:4 },
} as const satisfies Record<SoloGame,{name:string;image:string;capacity:number}>;
export const channelIds = Object.keys(tvGames) as SoloGame[];
