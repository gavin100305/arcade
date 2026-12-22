// Each game owns a short, ordered set of skills. Training has no room,
// score or network dependencies and can also run between rounds.
export const lessons = {
  Racing: [
    ["gas", "Hold Gas to hit 30 km/h"],
    ["left", "Steer left with arrows or tilt"],
    ["right", "Now steer right"],
    ["drift", "Hold Drift while steering"],
    ["brake", "Brake to slow down"],
    ["recover", "Tap reset to recover your kart"],
  ],
  Boxing: [
    ["Move", "Drag the stick to move into range"],
    ["Jab", "Tap Jab for a quick opener"],
    ["Cross", "Follow up with a stronger Cross"],
    ["Block", "Hold Block to guard"],
    ["Dodge", "Tap Dodge to evade a hit"],
    ["Uppercut", "Use Uppercut at close range"],
    ["Kick", "Kick to reach a distant opponent"],
    ["Slam", "Finish with a heavy Slam"],
  ],
  Dodgeball: [
    ["move", "Drag the stick to move"],
    ["target", "Pick a rival with a target button"],
    ["style", "Pick Curve to bend your throw"],
    ["throw", "Hold Throw, then release to fire"],
    ["dodge", "Tap Duck / dodge to evade"],
    ["catch", "Wait for the catch signal"],
    ["block", "Use your ball to block a hit"],
    ["pass", "Pass the ball to your teammate"],
  ],
} as const;
export type Game = keyof typeof lessons;
export type Skill = (typeof lessons)[Game][number][0];

export function advance(game: Game, step: number, action: Skill) {
  return lessons[game][step]?.[0] === action ? step + 1 : step;
}

export function progressKey(game: Game) {
  return "arcade.training.v1." + game;
}

export function catchCue(remaining: number) {
  return remaining > 217 ? "Too early" : remaining < 0 ? "Too late" : "Caught!";
}
