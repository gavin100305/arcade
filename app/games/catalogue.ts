export const games = [
  { id: "racing", athlete: null, title: "Car Racing", players: "1–4", copy: "Race three computer drivers on your laptop or host a room for friends. Chase boosts and brake early for tight turns." },
  { id: "boxing", athlete: "king", title: "Boxing", players: "1–2", copy: "Read the windup, slip past a punch and land your counter. Beat the computer or a friend in a best-of-three bout." },
  { id: "football", athlete: "volley", title: "Penalty Shootout", players: "1–2", copy: "Pick a corner while the keeper chooses where to dive. Both choices stay secret until the kick." },
  { id: "bowling", athlete: "pinny", title: "Bowling", players: "2–4", copy: "Swipe to roll, curve your shot and watch the pins scatter. Everyone gets a lane on the same screen." },
  { id: "dodgeball", athlete: "ember", title: "Dodgeball", players: "1 or 4", copy: "Race for the ball, duck a throw or catch it to bring your teammate back. Win two rounds with a CPU partner or play 2 vs 2 with friends." },
] as const;

export type Game = typeof games[number];
export const controls = {
  racing: "WASD or arrows to drive · Space to drift · R to recover",
  boxing: "Arrows to move · J K L to punch · D to dodge · F to block · U I for power attacks",
  football: "Swipe to shoot or dive · Arrows to aim · Space to confirm",
  bowling: "Swipe to roll · Tilt for spin",
  dodgeball: "WASD to move · Space to throw · F to catch or block · G to dodge · Q to pass",
};

export const playable = { racing: "Racing", boxing: "Boxing", football: "Penalties", dodgeball: "Dodgeball" } as const;
export type Slug = keyof typeof playable;
export function isPlayable(id: string): id is Slug {
  return Object.hasOwn(playable, id);
}
