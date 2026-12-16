import { Group, LatheGeometry, Mesh, MeshStandardMaterial, SphereGeometry, Vector2 } from "three";
import type { Robot } from "./robot";

export const deliveries = ["Straight", "Power roll", "Hook left", "Hook right", "Loft"] as const;
export type Delivery = (typeof deliveries)[number];
export const bowlers = {
  cherry: { name: "Cherry", number: "22", color: "#eb3346", suit: 0xffe8d8, ball: 0xa5102c, trim: 0xffce95, roll: "Hook left" },
  vinyl: { name: "Vinyl", number: "45", color: "#393438", suit: 0x252024, ball: 0x272226, trim: 0xffb630, roll: "Hook right" },
  pinny: { name: "Pinny", number: "06", color: "#fff8ed", suit: 0xb8272e, ball: 0xfff8ed, trim: 0xe53729, roll: "Loft" },
  ace: { name: "Ace", number: "07", color: "#ffbf1f", suit: 0x373030, ball: 0xffae19, trim: 0x30272a, roll: "Power roll" },
} as const;
export type Bowler = keyof typeof bowlers;
export function isBowler(id: string): id is Bowler {
  return Object.hasOwn(bowlers, id);
}

type XYZ = [number, number, number];
type Shell = (parent: Group, size: XYZ, at: XYZ, color: number | MeshStandardMaterial, bevel?: number) => Mesh;
type Arm = Pick<Robot["left"], "side" | "shoulder" | "lower" | "foot" | "elbow">;

export function bowlingKit(id: Bowler, head: Group, body: Group, limbs: Arm[], shell: Shell, accent: MeshStandardMaterial) {
  const { trim } = bowlers[id];
  const ivory = 0xfff7e9, ink = 0x241e21;
  for (const { side: s, shoulder, elbow, lower, foot } of limbs) {
    // Contrast lapels, cuff piping and two-tone rental shoes.
    shell(body, [0.115, 0.22, 0.058], [s * 0.132, 0.253, 0.286], trim, 0.022).rotation.z = -s * 0.58;
    shell(body, [0.052, 0.37, 0.036], [s * 0.337, -0.062, 0.255], trim, 0.015);
    shell(shoulder, [0.25, 0.065, 0.25], [0, -0.244, 0], trim, 0.018);
    shell(lower, [0.27, 0.056, 0.294], [0, -0.12, 0.02], accent, 0.02);
    shell(foot, [0.31, 0.137, 0.187], [0, 0.043, 0.231], accent, 0.05);
    shell(foot, [0.306, 0.139, 0.042], [0, 0.046, 0.137], trim, 0.016);
    if (s < 0) {
      shell(elbow, [0.26, 0.13, 0.265], [0, -0.263, 0], ink, 0.032);
      shell(elbow, [0.263, 0.047, 0.269], [0, -0.26, 0], trim, 0.014);
    }
    if (id === "vinyl") {
      shell(head, [0.119, 0.395, 0.155], [s * 0.4, 0.124, 0], ink, 0.055).rotation.z = s * 0.27;
      shell(head, [0.19, 0.435, 0.414], [s * 0.456, -0.038, 0], trim, 0.094);
      shell(head, [0.16, 0.31, 0.315], [s * 0.49, -0.038, 0], ink, 0.08);
    }
    if (id === "cherry") {
      shell(head, [0.231, 0.17, 0.148], [0.242 + s * 0.134, 0.315, 0.186], accent, 0.063).rotation.z = s * 0.47;
      shell(head, [0.067, 0.071, 0.033], [0.242 + s * 0.16, 0.333, 0.257], ivory, 0.016);
    }
  }
  if (id === "cherry") {
    shell(head, [0.846, 0.09, 0.64], [0, 0.168, 0.01], trim, 0.043);
    shell(head, [0.129, 0.144, 0.17], [0.242, 0.291, 0.206], trim, 0.049);
  } else if (id === "vinyl") {
    shell(head, [0.8, 0.113, 0.156], [0, 0.321, 0], ink, 0.054);
    for (let i = -2; i <= 2; i++)
      shell(body, [0.04, 0.07 + 0.04 * (2 - Math.abs(i)), 0.035], [i * 0.06, 0.155, 0.302], trim, 0.014);
  } else if (id === "pinny") {
    // A miniature turned pin with two painted neck rings.
    const profile = [[0.085, 0.28], [0.122, 0.35], [0.118, 0.414], [0.064, 0.504], [0.06, 0.56],
      [0.081, 0.603], [0.071, 0.652], [0.041, 0.675], [0, 0.686]];
    const pin = new Mesh(new LatheGeometry(profile.map(([x,y]) => new Vector2(x,y)), 32), accent);
    pin.castShadow = true;
    head.add(pin);
    for (const y of [0.509, 0.55])
      shell(head, [0.14, 0.023, 0.14], [0, y, 0], trim, 0.011);
    shell(head, [0.825, 0.064, 0.622], [0, 0.179, 0.02], trim, 0.031);
  } else {
    shell(head, [0.854, 0.105, 0.636], [0, 0.178, 0], ink, 0.051);
    shell(head, [0.876, 0.064, 0.337], [0, 0.168, 0.354], accent, 0.031);
    for (let i = -3; i <= 3; i++)
      shell(head, [0.068, 0.058, 0.031], [i * 0.074, 0.22, 0.316], i % 2 ? ink : ivory, 0.008);
  }
}

// Spherical inlays turn with the ball, making the spin readable on release.
export function stripeBall(ball: Group, id: Bowler) {
  const mat = new MeshStandardMaterial({ color: bowlers[id].trim, roughness: 0.26 });
  const bands = id === "vinyl" ? [-0.24, -0.12, 0, 0.12, 0.24] : id === "ace" ? [0] : [-0.14, 0.14];
  for (const angle of bands) {
    const width = id === "ace" ? 0.37 : id === "vinyl" ? 0.05 : 0.12;
    const mesh = new Mesh(new SphereGeometry(0.352, 64, 8, 0, Math.PI * 2, Math.PI / 2 + angle - width / 2, width), mat);
    mesh.rotation.set(0.58, 0, id === "cherry" ? -0.65 : 0.6);
    ball.add(mesh);
  }
}
