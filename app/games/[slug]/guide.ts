import { trackNames, type TrackId } from "@/lib/pairing/lobby";
import type { Slug } from "../catalogue";

export const circuits: TrackId[] = ["keys", "kitsune", "canyon", "city"];
export const guides = {
  racing: {
    role: "kart",
    solo: "Solo race",
    headline: "Beat the pack",
    rooms: "2–4 drivers",
    pitch:
      "Race across coastal flyovers, mountain passes, red rock canyons and busy city streets. Drift through the bends and beat the pack to the flag.",
    challenge:
      "Take on three CPU drivers. Pick a circuit and set the race length from one to five laps in the lobby.",
    heading: "Pick a circuit",
    views: [
      [
        trackNames.keys,
        "Climb above the lagoon, brake for the clifftop hairpin and drop under the bridges. Look for a shield before the roadblocks.",
      ],
      [
        trackNames.kitsune,
        "Follow the lanterns through the narrow mountain hairpins. Save your boost for the valley descent after the shrine.",
      ],
      [
        trackNames.canyon,
        "Hit the turquoise lanes on the climb past the wind farm. Ease off before the downhill chicane beyond the twin underpasses.",
      ],
      [
        trackNames.city,
        "Read the headlights on Central Avenue. Move one lane over before the oncoming cars reach you.",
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
    challenge: "Pick Rookie, Pro or Champion. Set the bout length in the lobby and win a majority of the rounds to take the belt.",
    heading: "Inside the arena",
    views: [
      [
        "The ring",
        "Keep space behind you. A step toward the centre gives you room to dodge when a heavy punch comes your way.",
      ],
      [
        "Ringside",
        "Both fighters get an entrance through the crowd. Take the arena tour to watch the walkouts or try your controls before the bell.",
      ],
      [
        "Face-off",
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
  football: {
    role: "player",
    solo: "Solo shootout",
    headline: "Hold your nerve",
    rooms: "2 players · Head to head",
    pitch:
      "Five kicks each. Take turns at the spot and in goal. Pick your corner in secret, then watch the shot unfold together. A tie goes to sudden death.",
    challenge:
      "Face a computer opponent at three difficulty levels. Try a low drive, bend a shot around the gloves or stand your ground in the middle.",
    heading: "Aurora Park",
    views: [
      ["The spot", "Eleven metres from the line. A fast strike leaves less time for the keeper to get across. Aim just inside the post to leave room for curl."],
      ["The stands", "The floodlights come on as the teams walk out. Watch the crowd behind the goal when a shot hits the net."],
      ["West gate", "Follow the flags above the entrance plaza. The team colours run around the roof all the way to the far stand."],
    ],
    keyboard: [
      ["Aim a shot or save", "Arrow keys"],
      ["Power or dive speed", "W / S"],
      ["Bend the shot", "A / D"],
      ["Lock in your choice", "Space"],
    ],
    phone: [
      ["Shoot or dive", "Swipe to the target"],
      ["More power or reach", "Swipe faster"],
      ["Curl the ball", "Bend the swipe"],
      ["Place it precisely", "Tap, then confirm"],
    ],
    tip: "The keeper sees the same goal as the shooter. To cover the right post, aim right. Leave the target centred to hold your ground.",
  },
  dodgeball: {
    role: "player",
    solo: "Solo match",
    headline: "Own the court",
    rooms: "2–4 players · 2 vs 2",
    pitch:
      "Rush the centre line with your teammate. Dodge a throw, catch one to bring your partner back and win two rounds for your team.",
    challenge:
      "Play solo or bring friends. With two or three players, the host can choose Rookie, Pro or Champion for the CPU teammates who fill the open spots.",
    heading: "Read the court",
    views: [
      [
        "The court",
        "Gold and Crimson defend opposite halves of the court. Split up so you can cover both lanes and give your partner a clear pass.",
      ],
      [
        "Midcourt",
        "Two balls start on the centre line. Sprint for one or hang back to catch the first throw. A clean catch can bring a teammate off the bench.",
      ],
      [
        "Crimson end",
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
    views: [string, string][];
    keyboard: [string, string][];
    phone: [string, string][];
    tip: string;
  }
>;
