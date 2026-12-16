// Keep this catalogue independent of the Three.js builders on the landing page.
export const teams = {
  Racing: ["bolt", "inferno", "carbon", "ghost", "diesel", "copper"],
  Boxing: ["king", "bandit", "lucky", "rumble", "boxing"],
  Penalties: ["flare", "volley", "mitts", "onyx", "football"],
  Bowling: ["cherry", "vinyl", "pinny", "ace", "bowling"],
  Dodgeball: ["dash", "ember", "orbit", "tank", "dodgeball"],
} as const;
export type Game = keyof typeof teams;
export const games = Object.keys(teams) as Game[];
export const avatars = ["wave", ...Object.values(teams).flat()] as const;
export type Avatar = (typeof avatars)[number];
export const scenes = ["Finish line", "Spotlight", "Sunset", "Hardcourt", "Lanes", "Classic"] as const;
export const faces = ["Calm", "Happy", "Focused"] as const;
export const frames = ["Simple", "Gold", "Rally"] as const;
export const colours = { yellow: "#ffe04b", red: "#ff5154", orange: "#ff903c", pink: "#ff91a5" };
export const titles = ["Rookie", "Speedster", "Hotshot", "Wildcard", "Captain"] as const;
export const storageKey = "arcade.profile.v1";
export function avatarName(id: Avatar) {
  const labels: Partial<Record<Avatar, string>> = {
    wave: "Mascot", boxing: "Boxer", football: "Footballer", bowling: "Bowler", dodgeball: "Dodgeball",
  };
  return labels[id] ?? id[0].toUpperCase() + id.slice(1);
}

export type Guest = {
  version: 1;
  id: string;
  createdAt: number;
  username: string;
  avatar: Avatar;
  background: (typeof scenes)[number];
  expression: (typeof faces)[number];
  frame: (typeof frames)[number];
  title: (typeof titles)[number];
  color: keyof typeof colours;
  favourites: { [K in Game]: (typeof teams)[K][number] };
};

function pick<T>(items: readonly T[]) {
  return items[Math.floor(Math.random() * items.length)];
}
export function nickname() {
  return pick(["Turbo", "Toasty", "Wobbly", "Dizzy", "Crispy", "Pocket", "Sleepy", "Cosmic", "Mini", "Rapid", "Lucky", "Fizzy"]) +
    pick(["Mango", "Rocket", "Comet", "Panda", "Toast", "Waffle", "Penguin", "Bandit", "Kiwi", "Churro", "Tiger", "Mochi"]);
}
export function validName(value: string) {
  return value.trim().length > 0 && [...value.trim()].length <= 24 && !/[\p{Cc}\p{Zl}\p{Zp}]/u.test(value);
}
export function createGuest(): Guest {
  // getRandomValues also works on a phone visiting the laptop over LAN HTTP.
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return {
    version: 1,
    id: Array.from(bytes, b => b.toString(16).padStart(2, "0")).join(""),
    createdAt: Date.now(),
    username: nickname(),
    avatar: pick(avatars),
    background: pick(scenes),
    expression: "Calm",
    frame: "Simple",
    title: "Rookie",
    color: "yellow",
    favourites: { Racing: "bolt", Boxing: "king", Penalties: "flare", Bowling: "cherry", Dodgeball: "dash" },
  };
}

function option<T extends string>(values: readonly T[], value: unknown): T {
  return values.find(item => item === value) ?? values[0];
}

export function parseGuest(raw: string | null): Guest | null {
  if (!raw) return null;
  let data;
  try { data = JSON.parse(raw); } catch { return null; }
  if (data?.version !== 1 || typeof data.id !== "string" || !/^[0-9a-f]{32}$/.test(data.id)) return null;
  return {
    version: 1,
    id: data.id,
    createdAt: Number.isSafeInteger(data.createdAt) && data.createdAt > 0 && data.createdAt <= Date.now() ? data.createdAt : Date.now(),
    username: typeof data.username === "string" && validName(data.username) ? data.username.trim() : nickname(),
    avatar: option(avatars, data.avatar),
    background: option(scenes, data.background),
    expression: option(faces, data.expression),
    frame: option(frames, data.frame),
    title: option(titles, data.title),
    color: option(Object.keys(colours) as Guest["color"][], data.color),
    favourites: Object.fromEntries(games.map(game => [game, option(teams[game], data.favourites?.[game])])) as Guest["favourites"],
  };
}

export function saveGuest(guest: Guest) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(guest));
    return true;
  } catch { return false; }
}
export function loadGuest() {
  let guest: Guest | null = null;
  try { guest = parseGuest(localStorage.getItem(storageKey)); } catch { /* Storage can be blocked. */ }
  guest ??= createGuest();
  return { guest, persisted: saveGuest(guest) };
}
