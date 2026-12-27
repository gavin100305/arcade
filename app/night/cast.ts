import type { Avatar } from "../profile/guest";

export const cast = ["volley", "ember", "king", "lucky", "bandit"] as const satisfies readonly Avatar[];
export const moves = ["Wave", "Air Guitar", "Hip Roll", "Swing Turn"] as const;

// Keep the shortest path around a circular lineup, even during fast selections.
export function offset(index: number, selected: number) {
  const distance = index - selected;
  return distance - cast.length * Math.round(distance / cast.length);
}
