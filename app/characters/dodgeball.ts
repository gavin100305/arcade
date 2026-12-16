import { Group, Mesh, MeshStandardMaterial, SphereGeometry, TorusGeometry } from "three";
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
