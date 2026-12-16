import { Group, MathUtils, Vector3, Mesh, MeshStandardMaterial, SphereGeometry, TorusGeometry } from "three";
import type { Robot } from "./robot";

export const throws = ["Overhand", "Sidearm", "Jump throw", "Curve"] as const;
export const defenses = ["Catch", "Duck", "Dodge left", "Dodge right"] as const;
export type CourtMove = (typeof throws)[number] | (typeof defenses)[number];

export const court = {
  dash: { name: "Dash", number: "04", color: "#ffce27", suit: 0xfff9ee, trim: 0x342828, ball: 0xf6aa18, play: "Jump throw" },
  ember: { name: "Ember", number: "18", color: "#f33b29", suit: 0x342529, trim: 0xffad29, ball: 0xe7391e, play: "Sidearm" },
  orbit: { name: "Orbit", number: "00", color: "#fff9ef", suit: 0xaba4a0, trim: 0xe44529, ball: 0xfff4da, play: "Curve" },
  tank: { name: "Tank", number: "32", color: "#414045", suit: 0xf48033, trim: 0xff913a, ball: 0x373336, play: "Catch" },
} as const;
export type CourtPlayer = keyof typeof court;
export function isCourtPlayer(id: string): id is CourtPlayer {
  return Object.hasOwn(court, id);
}

type XYZ = [number, number, number];
type Shell = (parent: Group, size: XYZ, at: XYZ, material: number | MeshStandardMaterial, bevel?: number) => Mesh;
type Limb = Pick<Robot["left"], "side" | "shoulder" | "elbow" | "lower" | "foot">;

export function courtKit(id: CourtPlayer, head: Group, body: Group, limbs: Limb[], shell: Shell, accent: MeshStandardMaterial) {
  const { trim } = court[id];
  const ink = 0x252123, ivory = 0xfff9ed;
  for (const { side: s, shoulder, elbow, lower, foot } of limbs) {
    shell(body, [0.088, 0.167, 0.043], [s * 0.309, 0.172, 0.283], trim, 0.02).rotation.z = -s * 0.48;
    shell(elbow, [0.252, 0.127, 0.268], [0, -0.248, 0], trim, 0.031);
    shell(elbow, [0.257, 0.028, 0.274], [0, -0.24, 0], ivory, 0.011);
    shell(lower, [0.28, 0.205, 0.125], [0, -0.056, 0.138], ink, 0.056);
    shell(foot, [0.316, 0.074, 0.42], [0, 0.034, 0.1], accent, 0.034);
    shell(foot, [0.319, 0.102, 0.064], [0, 0.063, 0.13], trim, 0.027).rotation.x = -0.4;
    if (id === "dash") {
      for (let i = 0; i < 3; i++) {
        const fin = shell(head, [0.09, 0.092, 0.49 - i * 0.1], [s * 0.44, 0.129 - i * 0.085, -0.146], i === 1 ? ink : accent, 0.042);
        fin.rotation.set(0.62, -s * 0.35, 0);
      }
      shell(head, [0.077, 0.085, 0.54], [s * 0.082, 0.284, 0], ink, 0.03);
    } else if (id === "ember") {
      const horn = new Group();
      horn.position.set(s * 0.267, 0.222, 0);
      horn.rotation.z = -s * 0.51;
      head.add(horn);
      shell(horn, [0.175, 0.226, 0.216], [0, 0.08, 0], ink, 0.064);
      shell(horn, [0.128, 0.156, 0.16], [-s * 0.028, 0.207, 0], trim, 0.057).rotation.z = s * 0.64;
      shell(shoulder, [0.27, 0.116, 0.26], [0, -0.107, 0], accent, 0.045);
    } else if (id === "orbit") {
      shell(head, [0.143, 0.286, 0.295], [s * 0.414, -0.016, 0], trim, 0.069);
      shell(shoulder, [0.279, 0.18, 0.28], [0, -0.126, 0], accent, 0.076);
    } else {
      shell(shoulder, [0.4, 0.291, 0.486], [s * 0.045, -0.048, 0], accent, 0.107);
      shell(shoulder, [0.411, 0.06, 0.438], [s * 0.047, -0.085, 0], trim, 0.026);
      shell(head, [0.15, 0.368, 0.427], [s * 0.384, -0.078, 0.075], ink, 0.071);
      shell(head, [0.08, 0.262, 0.117], [s * 0.31, -0.166, 0.326], trim, 0.038);
    }
  }
  if (id === "orbit") {
    const metal = new MeshStandardMaterial({ color: 0xffb526, metalness: 0.36, roughness: 0.25 });
    const ring = new Mesh(new TorusGeometry(0.445, 0.023, 12, 56), metal);
    ring.position.y = 0.398;
    ring.rotation.x = 1.32;
    ring.rotation.y = -0.16;
    const satellite = new Mesh(new SphereGeometry(0.079, 24, 16), metal);
    satellite.position.x = 0.445;
    ring.add(satellite);
    head.add(ring);
  } else if (id === "tank") {
    shell(head, [0.183, 0.076, 0.55], [0, 0.29, 0], trim, 0.032);
    shell(head, [0.66, 0.065, 0.076], [0, -0.201, 0.39], trim, 0.03);
  }
}

export function courtBall(ball: Group, id: CourtPlayer) {
  const seam = new MeshStandardMaterial({ color: court[id].trim, roughness: 0.71 });
  for (const tilt of [-0.79, 0.79]) {
    const band = new Mesh(new TorusGeometry(0.348, 0.012, 8, 56), seam);
    band.rotation.set(tilt, 0.71, 0);
    ball.add(band);
  }
}

export function courtPortrait(bot: Robot) {
  const { athlete, right, left, head } = bot;
  switch (bot.courtPlayer) {
    case "dash":
      athlete.rotation.set(0.09, 0.19, -0.28);
      left.shoulder.rotation.z = 1.31;
      right.upper.rotation.x = -1;
      left.lower.rotation.x = 1.04;
      break;
    case "ember":
      athlete.rotation.set(0.06, 0.48, 0.14);
      right.shoulder.rotation.set(0.14, 0, -1.57);
      right.elbow.rotation.x = -0.6;
      left.shoulder.rotation.set(-1.11, 0, 0.68);
      head.rotation.y = -0.25;
      break;
    case "orbit":
      athlete.rotation.set(-0.06, -0.33, 0.25);
      right.shoulder.rotation.z = -1.42;
      left.shoulder.rotation.z = 2.06;
      right.upper.rotation.x = 0.58;
      left.upper.rotation.x = -0.73;
      break;
    case "tank":
      athlete.rotation.set(0, 0.24, -0.04);
      right.shoulder.rotation.set(-0.51, 0.23, -0.27);
      left.shoulder.rotation.set(-0.82, 0, 0.62);
      left.elbow.rotation.x = -1.13;
      right.upper.rotation.set(-0.27, 0, -0.38);
      left.upper.rotation.set(-0.27, 0, 0.38);
      break;
  }
}

export function isDefense(move: CourtMove): move is (typeof defenses)[number] {
  return defenses.some((name) => name === move);
}

export function throwStyle(bot: Robot, move: CourtMove, t: number) {
  const { body, head, right, athlete } = bot;
  const step = (start: number, end: number) => MathUtils.smoothstep(t, start, end);
  const swing = step(0.1, 0.32) - step(0.48, 0.83);
  if (move === "Jump throw") {
    const u = MathUtils.clamp((t - 0.27) / 0.36, 0, 1);
    const air = 4 * u * (1 - u);
    const bend = 0.6 * (step(0, 0.18) - step(0.18, 0.27) + step(0.63, 0.7) - step(0.7, 0.9));
    athlete.position.y += 0.46 * air - 0.931 * (1 - Math.cos(bend));
    for (const leg of [right, bot.left]) {
      leg.upper.rotation.x = -bend + leg.side * 0.55 * air;
      leg.lower.rotation.x = 2 * bend + 0.48 * air;
      leg.foot.rotation.x = -bend;
    }
    right.shoulder.rotation.x -= 0.19 * air;
  } else if (move === "Sidearm") {
    body.rotation.z = 0.31 * swing;
    head.rotation.z = -0.22 * swing;
    right.shoulder.rotation.z -= 0.71 * swing;
    right.hand.rotation.z = -0.67 * swing;
  } else if (move === "Curve") {
    body.rotation.y -= 0.36 * swing;
    right.hand.rotation.z = 1.35 * (step(0.31, 0.46) - step(0.6, 0.81));
    right.elbow.rotation.z = -0.41 * swing;
  }
}

type Defense = (typeof defenses)[number];
export function evade(bot: Robot, move: Defense, t: number) {
  const { athlete, body, head, right, left } = bot;
  const shift = MathUtils.smoothstep(t, 0.1, 0.31) - MathUtils.smoothstep(t, 0.57, 0.84);
  const side = move === "Dodge left" ? -1 : move === "Dodge right" ? 1 : 0;
  const duck = move === "Duck" ? shift : 0;
  const catchBall = move === "Catch" ? shift : 0;
  const bend = 0.18 + 0.23 * shift + 0.72 * duck;
  athlete.position.y = 1.114 - 0.931 * (1 - Math.cos(bend));
  athlete.position.x = side * 1.05 * shift;
  body.rotation.set(0.97 * duck, 0, -side * 0.57 * shift);
  head.rotation.set(-0.43 * duck, 0, side * 0.22 * shift);
  for (const limb of [right, left]) {
    limb.upper.rotation.set(-bend, 0, limb.side * 0.16 - side * 0.35 * shift);
    limb.lower.rotation.x = 2 * bend;
    limb.foot.rotation.x = -bend;
    limb.shoulder.rotation.set(-0.48 - 0.72 * catchBall, -limb.side * 0.12, limb.side * 0.47 * (1 - catchBall - Math.abs(side) * shift));
    limb.elbow.rotation.x = -0.76;
  }
}

// Incoming balls pass behind a ducking or sidestepping player. A successful
// catch instead follows the midpoint of the wrists, including manual joint edits.
export function incoming(bot: Robot, move: Defense, t: number) {
  const { dodgeball: ball, left, right, root } = bot;
  const smooth = MathUtils.smoothstep;
  const caught = move === "Catch";
  const travel = MathUtils.clamp((t - 0.15) / 0.3, 0, 1);
  if (caught) {
    const middle = left.hand.localToWorld(new Vector3(0, -0.14, 0));
    middle.lerp(right.hand.localToWorld(new Vector3(0, -0.14, 0)), 0.5);
    root.worldToLocal(middle);
    ball.position.set(0, 1.6, 3.6).lerp(middle, travel);
    ball.position.z += 0.09;
  } else {
    ball.position.set(0, move === "Duck" ? 2.66 : 2.18, 4.5 - 10 * t);
  }
  ball.rotation.set(-5 * (caught ? travel : t * 3), 0, 0.32);
  ball.scale.setScalar(Math.max(0.0001, smooth(t, 0.15, 0.23) - smooth(t, 0.58, 0.7)));
}
