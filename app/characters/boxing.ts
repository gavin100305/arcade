import * as T from "three";
import type { Robot } from "./robot";

export const fighters = {
  king: { name: "King", number: "01", color: "#ffc233", suit: 0x302727, move: "Double jab" },
  bandit: { name: "Bandit", number: "17", color: "#434047", suit: 0xb32627, move: "Slip and counter" },
  lucky: { name: "Lucky", number: "08", color: "#fff7e8", suit: 0xffb431, move: "Spring uppercut" },
  rumble: { name: "Rumble", number: "55", color: "#ff792d", suit: 0x544841, move: "Left hook" },
};
export type Fighter = keyof typeof fighters;
export function isFighter(id: string): id is Fighter {
  return Object.hasOwn(fighters, id);
}

type Kit = {
  head: T.Group;
  hips: T.Group;
  right: T.Group;
  left: T.Group;
  shell: (
    p: T.Object3D,
    size: [number, number, number],
    at: [number, number, number],
    color: number | T.MeshStandardMaterial,
    bevel?: number,
  ) => T.Mesh;
  accent: T.MeshStandardMaterial;
};
export function dressFighter(id: Fighter, { head, hips, right, left, shell, accent }: Kit) {
  const ink = 0x241f20,
    ivory = 0xfff7e8,
    red = 0xef302e,
    steel = 0x99928a;
  const gold = new T.MeshStandardMaterial({ color: 0xffbd31, roughness: 0.28, metalness: 0.38 });
  const trim = { king: gold, bandit: red, lucky: 0xf06657, rumble: steel }[id];
  const round = (p: T.Group, r: number, z: number, y: number, mat: T.MeshStandardMaterial) => {
    const medal = new T.Mesh(new T.CylinderGeometry(r, r, 0.04, 32), mat);
    medal.rotation.x = Math.PI / 2;
    medal.position.set(0, y, z);
    medal.castShadow = true;
    p.add(medal);
  };
  // The belt sits below the numbered jersey, independent of waist rotation.
  shell(hips, [0.735, 0.18, 0.483], [0, 0.09, 0], id === "lucky" ? ivory : ink, 0.065);
  shell(hips, [0.34, 0.16, 0.051], [0, 0.09, 0.235], trim, 0.024);
  for (const s of [-1, 1]) {
    const glove = s < 0 ? right : left;
    shell(glove, [0.405, 0.041, 0.41], [0, 0.112, 0], trim, 0.018);
    shell(hips, [0.075, 0.122, 0.04], [s * 0.25, 0.09, 0.238], trim, 0.018);
    if (id === "king") {
      shell(head, [0.063, 0.122, 0.12], [s * 0.196, 0.32, 0], gold, 0.028);
      shell(glove, [0.46, 0.045, 0.37], [0, -0.09, 0], ink, 0.022);
    } else if (id === "bandit") {
      shell(head, [0.116, 0.121, 0.445], [s * 0.365, 0.178, 0], red, 0.055);
      shell(glove, [0.136, 0.098, 0.055], [0, -0.14, 0.225], red, 0.024).rotation.z = s * 0.48;
    } else if (id === "lucky") {
      const ear = new T.Group();
      ear.position.set(s * 0.163, 0.24, 0);
      ear.rotation.z = -s * (s < 0 ? 0.41 : 0.17);
      head.add(ear);
      shell(ear, [0.161, 0.405, 0.13], [0, 0.18, 0], accent, 0.062);
      shell(ear, [0.081, 0.254, 0.028], [0, 0.202, 0.061], trim, 0.014);
      shell(glove, [0.399, 0.086, 0.405], [0, 0.067, 0], trim, 0.03);
    } else {
      glove.scale.setScalar(1.12);
      shell(head, [0.145, 0.332, 0.36], [s * 0.398, -0.02, -0.008], ink, 0.072);
      shell(head, [0.115, 0.276, 0.263], [s * 0.442, -0.02, -0.008], steel, 0.055);
      for (const h of [-0.08, 0, 0.08])
        shell(head, [0.04, 0.035, 0.18], [s * 0.492, h - 0.02, 0], ink, 0.014);
      shell(glove, [0.395, 0.133, 0.399], [0, 0.089, 0], steel, 0.038);
      for (const x of [-0.12, 0, 0.12]) shell(glove, [0.065, 0.083, 0.428], [x, 0.092, 0], ink, 0.02);
    }
  }
  if (id === "king") {
    round(hips, 0.121, 0.279, 0.09, gold);
    const crown = new T.Group();
    head.add(crown);
    crown.position.set(0, 0.27, 0);
    crown.rotation.z = -0.08;
    const rim = new T.Mesh(new T.CylinderGeometry(0.279, 0.25, 0.12, 32), gold);
    rim.castShadow = true;
    crown.add(rim);
    for (let i = 0; i < 6; i++) {
      const angle = (i * Math.PI) / 3;
      const point = new T.Mesh(new T.ConeGeometry(0.126, 0.187, 4), gold);
      point.position.set(Math.sin(angle) * 0.203, 0.132, Math.cos(angle) * 0.203);
      point.rotation.y = angle;
      point.castShadow = true;
      crown.add(point);
      const bead = new T.Mesh(new T.SphereGeometry(0.035, 12, 8), gold);
      bead.position.copy(point.position);
      bead.position.y = 0.225;
      crown.add(bead);
    }
    shell(crown, [0.086, 0.086, 0.045], [0, 0.007, 0.272], red, 0.018).rotation.z = Math.PI / 4;
  } else if (id === "bandit") {
    shell(head, [0.844, 0.117, 0.708], [0, 0.183, 0], red, 0.061);
    shell(head, [0.167, 0.15, 0.16], [0.318, 0.169, -0.269], red, 0.055);
    for (const i of [0, 1])
      shell(head, [0.395, 0.095, 0.065], [0.5, 0.14 - i * 0.102, -0.335], red, 0.03).rotation.z =
        0.04 - i * 0.5;
    shell(head, [0.155, 0.068, 0.027], [0, 0.195, 0.354], ivory, 0.012).rotation.z = 0.36;
  } else if (id === "lucky") {
    round(hips, 0.084, 0.27, 0.09, gold);
    for (const s of [-1, 1]) shell(head, [0.088, 0.045, 0.028], [s * 0.24, -0.182, 0.316], trim, 0.014);
  } else {
    for (const i of [-1, 0, 1]) shell(head, [0.09, 0.065, 0.39], [i * 0.137, 0.294, 0], ink, 0.029);
    shell(head, [0.816, 0.084, 0.21], [0, 0.176, 0.281], ink, 0.036);
    shell(head, [0.635, 0.043, 0.035], [0, 0.185, 0.39], accent, 0.017);
  }
}

export function boxingMotion(bot: Robot, id: Fighter, portrait: boolean, action: boolean, time: number) {
  const { right: a, left: b, head, body, athlete } = bot;
  if (portrait) {
    const yaw = { king: 0.38, bandit: -0.43, lucky: 0.29, rumble: -0.33 }[id];
    athlete.rotation.set(-0.025, yaw, id === "lucky" ? -0.14 : 0.06);
    head.rotation.set(0.035, -yaw * 0.52, -0.08);
    a.upper.rotation.set(-0.4, 0, -0.34);
    a.lower.rotation.x = 0.42;
    b.upper.rotation.set(0.19, 0, 0.29);
    b.lower.rotation.x = 0.32;
    a.shoulder.rotation.set(-0.52, 0.18, -0.58);
    b.shoulder.rotation.set(-0.46, -0.23, 0.54);
    a.elbow.rotation.x = -1.75;
    b.elbow.rotation.x = -1.65;
    if (id === "king") {
      a.shoulder.rotation.set(-0.39, 0, -2.37);
      a.elbow.rotation.set(-0.22, 0, -0.52);
      b.elbow.rotation.x = -0.94;
    } else if (id === "bandit") {
      body.rotation.y = -0.31;
      a.shoulder.rotation.set(-1.34, 0.08, -0.12);
      a.elbow.rotation.x = -0.32;
      b.shoulder.rotation.z = 0.72;
    } else if (id === "lucky") {
      b.shoulder.rotation.set(-0.85, -0.12, 0.96);
      b.elbow.rotation.x = -1.27;
      a.upper.rotation.x = -0.88;
      a.lower.rotation.x = 1.1;
    } else {
      a.shoulder.rotation.z = -0.85;
      b.shoulder.rotation.z = 0.85;
      a.elbow.rotation.x = -1.05;
      b.elbow.rotation.x = -1.05;
      a.upper.rotation.z = -0.45;
      b.upper.rotation.z = 0.43;
    }
    return;
  }
  const t = (time % Math.PI) / Math.PI;
  const pulse = (center: number, width: number) => 1 - T.MathUtils.smoothstep(Math.abs(t - center), 0, width);
  const first = action ? pulse(0.32, 0.105) : 0;
  const second = action ? pulse(0.55, 0.125) : 0;
  const load = action ? pulse(0.34, 0.21) : 0;
  const sway = Math.sin(4 * time);
  let bend = 0.16 + 0.045 * sway;
  body.rotation.y = 0.09 * sway;
  head.rotation.y = -0.06 * sway;
  if (id === "king") {
    const jab = first + second;
    a.shoulder.rotation.set(-0.57 - 0.98 * jab, 0.23 * (1 - jab), -0.36 + 0.26 * jab);
    a.elbow.rotation.x = -1.76 + 1.67 * jab;
    body.rotation.y += 0.42 * jab;
  } else if (id === "bandit") {
    body.rotation.z += 0.45 * load - 0.19 * second;
    body.rotation.y -= 0.55 * second;
    b.shoulder.rotation.set(-0.6 - 0.95 * second, -0.25 * (1 - second), 0.41 - 0.32 * second);
    b.elbow.rotation.x = -1.72 + 1.62 * second;
    bend += 0.39 * load;
  } else if (id === "lucky") {
    bend += 0.54 * load - 0.095 * second;
    a.shoulder.rotation.set(-0.53 + 0.35 * load - 1.04 * second, 0.1, -0.36);
    a.elbow.rotation.x = -1.7 + 0.55 * load + 0.45 * second;
    body.rotation.y += 0.44 * second;
  } else {
    body.rotation.y += 0.42 * load - 0.7 * second;
    b.shoulder.rotation.set(-0.57 - 0.78 * second, -0.18 + 0.92 * second, 0.44 + 0.94 * load);
    b.elbow.rotation.x = -1.52 + 0.68 * second;
    bend += 0.31 * load;
  }
  plantFeet(bot, bend);
}

export const moves = ["Block", "Duck", "Weave", "Dodge left", "Pull back", "Dodge right", "Jab", "Cross", "Uppercut"] as const;
export const arcadeMoves = ["Front kick", "Side kick", "Stomp", "Hammer slam", "Jump slam", "Body slam"] as const;
export type Move = (typeof moves)[number] | (typeof arcadeMoves)[number] | "Signature";
export const neutralStance = { lean: 0, twist: 0, crouch: 0 };
export const moveDuration = Math.PI / 2;

// Screen-relative directions. Return to the same guard at both ends of every clip.
export function fight(bot: Robot, move: Move, time: number) {
  const { body, head, left, right } = bot;
  const t = (time % moveDuration) / moveDuration;
  const step = (a: number, b: number) => T.MathUtils.smoothstep(t, a, b);
  const hold = step(0.04, 0.26) - step(0.6, 0.92);
  const load = step(0, 0.2) - step(0.2, 0.38);
  const hit = step(0.2, 0.38) - step(0.4, 0.7);
  const block = move === "Block" ? hold : 0;
  const duck = move === "Duck" ? hold : move === "Weave" ? Math.sin(Math.PI * t) ** 4 : 0;
  const slip = move === "Weave" ? Math.sin(2 * Math.PI * t) * Math.sin(Math.PI * t) * 1.4
    : move === "Dodge left" ? hold : move === "Dodge right" ? -hold : 0;
  const pull = move === "Pull back" ? hold : 0;
  const lift = move === "Uppercut" ? load : 0;
  const bend = 0.22 + 0.48 * duck + 0.18 * Math.abs(slip) + 0.4 * lift + 0.1 * block;
  body.rotation.set(0.36 * duck - 0.39 * pull + 0.12 * block, -0.24 * slip, 0.49 * slip);
  head.rotation.set(-0.23 * duck + 0.25 * pull, 0.18 * slip, -0.23 * slip);
  for (const arm of [left, right]) {
    arm.shoulder.rotation.set(-1.03 - 0.32 * block, -arm.side * (0.12 + 0.23 * block), arm.side * 0.07);
    arm.elbow.rotation.x = -1.55 + 0.21 * block;
  }
  if (move === "Jab" || move === "Cross" || move === "Uppercut") {
    const arm = move === "Cross" ? right : left;
    const uppercut = move === "Uppercut";
    body.rotation.y = arm.side * (0.2 * load - (move === "Cross" ? 0.56 : 0.36) * hit);
    head.rotation.y = -0.7 * body.rotation.y;
    arm.shoulder.rotation.x += (uppercut ? 0.62 : 0.16) * load - (uppercut ? 0.9 : 0.54) * hit;
    arm.elbow.rotation.x += 0.32 * load + (uppercut ? 0.55 : 1.46) * hit;
  }
  plantFeet(bot, bend);
}

// Apply after the stance so the planted leg keeps its bend while the other leg lifts.
export function arcadeMotion(bot: Robot, move: Move, time: number) {
  const { body, head, left, right, athlete } = bot;
  const t = (time % moveDuration) / moveDuration;
  const step = (a: number, b: number) => T.MathUtils.smoothstep(t, a, b);
  const windup = step(0, 0.27) - step(0.28, 0.48);
  const impact = step(0.28, 0.48) - step(0.51, 0.79);
  const recover = step(0.51, 0.7) - step(0.7, 0.96);
  if (move === "Front kick" || move === "Side kick" || move === "Stomp") {
    const side = move === "Side kick";
    const leg = side ? left : right;
    const lift = windup + 0.46 * recover;
    const extend = move === "Stomp" ? 0 : impact;
    const balance = lift + extend;
    if (move === "Stomp") plantFeet(bot, -left.upper.rotation.x + 0.24 * impact);
    leg.upper.rotation.x -= 1.2 * lift + (side ? 0 : 1.45) * extend;
    leg.upper.rotation.z += side ? 1.46 * extend + 0.34 * lift : 0;
    leg.lower.rotation.x *= 1 - extend;
    leg.lower.rotation.x += 0.92 * lift;
    leg.foot.rotation.x += 0.23 * lift;
    body.rotation.z += leg.side * (side ? 0.46 : 0.2) * balance;
    body.rotation.x -= 0.22 * balance;
    head.rotation.z -= leg.side * 0.19 * balance;
    const counter = side ? right : left;
    counter.shoulder.rotation.z += counter.side * 1.1 * balance;
    counter.elbow.rotation.x += 0.84 * balance;
  } else if (move === "Hammer slam" || move === "Jump slam" || move === "Body slam") {
    const jump = move === "Jump slam";
    const grab = move === "Body slam";
    const air = T.MathUtils.clamp((t - 0.18) / 0.35, 0, 1);
    const reach = step(0, 0.14) - step(0.14, 0.3);
    const bend = -right.upper.rotation.x + 0.32 * reach + 0.61 * impact;
    plantFeet(bot, Math.min(1.06, bend));
    if (jump) athlete.position.y += 0.38 * 4 * air * (1 - air);
    body.rotation.x += 0.24 * reach - 0.3 * windup + 0.94 * impact;
    body.rotation.y += grab ? 0.66 * windup - 0.75 * impact : 0;
    head.rotation.x -= 0.45 * impact;
    for (const arm of [left, right]) {
      arm.shoulder.rotation.x += -0.5 * reach - (grab ? 1.05 : 1.95) * windup - 0.56 * impact;
      arm.shoulder.rotation.y -= arm.side * (grab ? 0.31 : 0.15) * (windup + impact);
      arm.elbow.rotation.x += 0.8 * reach + 1.22 * windup + 1.35 * impact;
    }
  }
}

function plantFeet(bot: Robot, bend: number) {
  bot.athlete.position.y = 1.114 - 0.931 * (1 - Math.cos(bend));
  for (const leg of [bot.right, bot.left]) {
    leg.upper.rotation.x = -bend;
    leg.lower.rotation.x = 2 * bend;
    leg.foot.rotation.x = -bend;
  }
}

export function adjustStance(bot: Robot, stance: typeof neutralStance) {
  const lean = T.MathUtils.degToRad(stance.lean);
  const twist = T.MathUtils.degToRad(stance.twist);
  bot.body.rotation.z += lean;
  bot.body.rotation.y += twist;
  bot.head.rotation.z -= lean * 0.55;
  bot.head.rotation.y -= twist * 0.7;
  if (stance.crouch) plantFeet(bot, Math.min(0.95, -bot.right.upper.rotation.x + stance.crouch * 0.005));
}
