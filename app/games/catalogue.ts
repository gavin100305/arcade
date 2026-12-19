export const games = [
  { id: "racing", athlete: null, title: "Car Racing", players: "2–4", copy: "Take the wheel in split-screen races. Steer from your phone and chase your friends through the final turn." },
  { id: "boxing", athlete: "king", title: "Boxing", players: "2", copy: "Read the windup, slip past a punch and land your counter. Two players, one ring, best of three." },
  { id: "football", athlete: "volley", title: "Penalty Shootout", players: "2", copy: "Pick a corner on your phone while the keeper chooses where to dive. Both choices stay secret until the kick." },
  { id: "bowling", athlete: "pinny", title: "Bowling", players: "2–4", copy: "Swipe to roll, curve your shot and watch the pins scatter. Everyone gets a lane on the same screen." },
  { id: "dodgeball", athlete: "ember", title: "Dodgeball", players: "4", copy: "Pair up for two against two. Duck a throw or catch the ball to bring your teammate back onto the court." },
] as const;

export type Game = typeof games[number];
export const controls = {
  racing: "Tilt to steer · Tap to brake",
  boxing: "Arrows to move · J K L to punch · D to dodge · F to block · U I for power attacks",
  football: "Swipe to shoot · Tap to dive",
  bowling: "Swipe to roll · Tilt for spin",
  dodgeball: "Drag to move · Tap to throw",
};
