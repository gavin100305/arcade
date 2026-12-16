import { parseGuest, storageKey } from "./guest";

export type Runs = { total: number; wins: number; best: number; streak: number; recent: number[] };
const empty: Runs = { total: 0, wins: 0, best: 0, streak: 0, recent: [] };
const key = (id: string) => `arcade.runs.v1.${id}`;
const count = (value: number) => Number.isSafeInteger(value) && value >= 0;
const score = (value: number) => count(value) && value <= 10;

export function readRuns(id: string): Runs {
  try {
    const runs = JSON.parse(localStorage.getItem(key(id)) ?? "null");
    if (runs && count(runs.total) && count(runs.wins) && runs.wins <= runs.total &&
        count(runs.streak) && runs.streak <= runs.wins && score(runs.best) &&
        Array.isArray(runs.recent) && runs.recent.length <= 5 && runs.recent.every(score)) return runs;
  } catch { /* Missing or unavailable browser storage. */ }
  return empty;
}

export function addRun(runs: Runs, cleared: number): Runs {
  const won = cleared === 10;
  return {
    total: runs.total + 1,
    wins: runs.wins + Number(won),
    best: Math.max(cleared, runs.best),
    streak: won ? runs.streak + 1 : 0,
    recent: [cleared, ...runs.recent.slice(0, 4)],
  };
}

export function recordRun(cleared: number) {
  try {
    const guest = parseGuest(localStorage.getItem(storageKey));
    if (guest) localStorage.setItem(key(guest.id), JSON.stringify(addRun(readRuns(guest.id), cleared)));
  } catch { /* A storage failure must never interrupt the demo. */ }
}
