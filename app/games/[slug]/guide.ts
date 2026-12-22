import { trackNames, type TrackId } from "@/lib/pairing/lobby";
import type { Slug } from "../catalogue";

export const circuits: TrackId[] = ["keys", "kitsune", "canyon"];
export const guides = {
  racing: {
    role: "kart",
    solo: "Solo race",
    headline: "Beat the pack",
    rooms: "2–4 drivers",
    pitch:
      "Race across coastal flyovers, mountain passes and red rock canyons. Drift through the bends and beat the pack to the flag.",
    challenge:
      "Take on three CPU drivers. Pick a circuit and set the race length from one to five laps in the lobby.",
    heading: "Pick a circuit",
    views: [
      [
        trackNames.keys,
        "/circuits/keys.webp",
        "Climb above the lagoon, brake for the clifftop hairpin and drop under the bridges. Look for a shield before the roadblocks.",
      ],
      [
        trackNames.kitsune,
        "/circuits/kitsune.webp",
        "Follow the lanterns through the narrow mountain hairpins. Save your boost for the valley descent after the shrine.",
      ],
      [
        trackNames.canyon,
        "/circuits/canyon.webp",
        "Hit the turquoise lanes on the climb past the wind farm. Ease off before the downhill chicane beyond the twin underpasses.",
      ],
    ],
    keyboard: [
      ["Accelerate / brake", "W / S"],
      ["Steer", "A / D"],
      ["Drift through a turn", "Space"],
      ["Recover your kart", "R"],
    ],
    phone: [
      ["Accelerate / slow down", "Gas / Brake"],
      ["Steer", "Arrows or Tilt"],
      ["Slide through a corner", "Steer + Drift"],
      ["Recover your kart", "Reset arrow"],
    ],
    tip: "A boost lasts three seconds. Line up a straight before you collect one.",
  },
  boxing: {
    role: "fighter",
    solo: "Solo fight",
    headline: "Take the belt",
    rooms: "2 fighters",
    pitch:
      "Walk through the crowd, step into the ring and read your rival. Make them miss, then land the counter that wins the round.",
    challenge: "Fight a CPU opponent over a best-of-three bout. Choose Rookie, Pro or Champion in the lobby.",
    heading: "Inside the arena",
    views: [
      [
        "The ring",
        "/venues/ring.webp",
        "Keep space behind you. A step toward the centre gives you room to dodge when a heavy punch comes your way.",
      ],
      [
        "The walkout",
        "/venues/walkout.webp",
        "Both fighters get an entrance through the crowd. Take the arena tour to watch the walkouts or try your controls before the bell.",
      ],
      [
        "Face-off",
        "/venues/faceoff.webp",
        "Open with a quick jab. A kick reaches farther, but a miss leaves you exposed. Watch your energy before committing to a slam.",
      ],
    ],
    keyboard: [
      ["Footwork", "Arrow keys"],
      ["Jab / cross / uppercut", "J / K / L"],
      ["Block / dodge", "F / D"],
      ["Kick / slam", "U / I"],
    ],
    phone: [
      ["Footwork", "Drag the stick"],
      ["Quick combination", "Jab then Cross"],
      ["Guard / evade", "Hold Block / tap Dodge"],
      ["Heavy attacks", "Kick or Slam"],
    ],
    tip: "Watch for the counter cue after a dodge. A fast jab can land before your opponent recovers.",
  },
  dodgeball: {
    role: "player",
    solo: "Solo match",
    headline: "Own the court",
    rooms: "4 players · 2 vs 2",
    pitch:
      "Rush the centre line with your teammate. Dodge a throw, catch one to bring your partner back and win two rounds for your team.",
    challenge:
      "Team up with a CPU partner against two rivals. Practise your timing in a solo drill before the match.",
    heading: "Read the court",
    views: [
      [
        "The court",
        "/venues/court.webp",
        "Gold and Crimson defend opposite halves of the court. Split up so you can cover both lanes and give your partner a clear pass.",
      ],
      [
        "Opening rush",
        "/venues/rush.webp",
        "Two balls start on the centre line. Sprint for one or hang back to catch the first throw. A clean catch can bring a teammate off the bench.",
      ],
      [
        "Crimson end",
        "/venues/crimson.webp",
        "A held ball doubles as a shield. Block an incoming shot or pass to an open teammate before the possession timer runs out.",
      ],
    ],
    keyboard: [
      ["Move / choose target", "WASD / E"],
      ["Charge and throw", "Hold Space, release"],
      ["Catch or block / dodge", "F / G"],
      ["Pass / change style", "Q / T"],
    ],
    phone: [
      ["Move / pick a rival", "Stick / target button"],
      ["Aim and fire", "Drag Throw, release"],
      ["Catch / block with a ball", "Catch / Block"],
      ["Evade / pass", "Duck or dodge / Pass"],
    ],
    tip: "Try a curve to catch a moving rival. Drag left off the Throw button to cancel a charged shot.",
  },
} satisfies Record<
  Slug,
  {
    role: string;
    solo: string;
    headline: string;
    rooms: string;
    pitch: string;
    challenge: string;
    heading: string;
    views: [string, string, string][];
    keyboard: [string, string][];
    phone: [string, string][];
    tip: string;
  }
>;
