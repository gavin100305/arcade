import { ballRadius as R, marks } from "./court";

export const hz = 60;
export const side = (i: number) => (i < 2 ? -1 : 1);
export const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
export type Point = { x: number; y: number; z: number };
export const point = (x = 0, y = 0, z = 0) => ({ x, y, z });
export const distance = (a: { x: number; z: number }, b: { x: number; z: number }) =>
  Math.hypot(a.x - b.x, a.z - b.z);
export function input() {
  return {
    x: 0,
    z: 0,
    aim: 0,
    target: -1,
    charge: false,
    fire: false,
    defend: false,
    catch: false,
    cancel: false,
    pass: false,
    style: 0,
  };
}
export type Input = ReturnType<typeof input>;
function spawn(i: number, x: number, z: number) {
  return {
    i,
    x,
    z,
    yaw: (-side(i) * Math.PI) / 2,
    vx: 0,
    vz: 0,
    out: false,
    safe: 0,
    target: i ^ 2,
    action: "",
    left: 0,
    recovery: 0,
    power: 0,
    aim: 0,
    style: 0,
    stride: 0,
    jump: 0,
    hits: 0,
    catches: 0,
    saves: 0,
    shots: 0,
  };
}
export function rally() {
  return {
    tick: 0,
    phase: "play" as "intro" | "ready" | "play" | "break" | "finished",
    age: 0,
    remaining: 3600,
    round: 1,
    score: [0, 0],
    winner: -1,
    baseline: [0, 0],
    players: marks(20, "Rush").map(({ x, z }, i) => spawn(i, x, z)),
    balls: [-1, 1].map((s, id) => ({
      id,
      x: s * 0.58,
      y: R,
      z: s * 2.32,
      vx: 0,
      vy: 0,
      vz: 0,
      spin: 0,
      owner: -1,
      from: -1,
      lock: 0,
      dead: 0,
      deadline: 0,
      passTo: -1,
      passTicks: 0,
      released: 0,
    })),
    event: "",
    at: -1,
    serial: 0,
    sudden: false,
  };
}
export type Rally = ReturnType<typeof rally>;
export type Player = Rally["players"][number];
export type Ball = Rally["balls"][number];
export function cue(s: Rally, event: string) {
  s.event = event;
  s.at = s.tick;
  s.serial++;
}
export function carrying(s: Rally, i: number) {
  return s.balls.find((b) => b.owner === i);
}
export function local(p: Player, right: number, y: number, forward: number) {
  const c = Math.cos(p.yaw),
    d = Math.sin(p.yaw);
  return point(p.x + c * right + d * forward, y, p.z - d * right + c * forward);
}
export function crouch(p: Player) {
  return p.action === "duck" ? Math.min(1, p.left / 4, (28 - p.left) / 4) : 0;
}
export function rise(p: Player) {
  return 0.62 * Math.sin((Math.PI * p.jump) / 22);
}
export function releaseTicks(p: Player) {
  return 7 + Math.round(p.power * 6);
}
export function wind(p: Player) {
  if (p.action === "load") return p.power * 0.8;
  if (p.action === "throw")
    return Math.min(1, p.left / 4, 0.8 * p.power + (releaseTicks(p) - p.left + 1) * 0.32);
  return 0;
}
// Shared world-space grip. The render rig solves the wrist behind this point.
export function hand(p: Player) {
  const w = wind(p),
    reach = p.action === "throw" ? clamp(1 - p.left / 4, 0, 1) : 0;
  const open = p.action === "catch" || p.action === "block";
  return local(
    p,
    open ? 0 : side(p.i) * (0.39 + 0.38 * w - 0.15 * reach),
    1.36 + 0.55 * w + 0.25 * reach - 0.84 * crouch(p) + rise(p) - (p.style === 1 ? 0.69 * (w + reach) : 0),
    open ? 0.8 : 0.61 - 0.86 * w + 0.29 * reach,
  );
}
function stop(p: Player) {
  p.left = 0;
  p.action = "";
  p.power = 0;
}
export function possess(s: Rally, b: Ball, p: Player) {
  Object.assign(b, hand(p), {
    owner: p.i,
    from: -1,
    lock: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    spin: 0,
    deadline: s.tick + 300,
    passTo: -1,
    passTicks: 0,
  });
  p.safe = 0;
}
function loose(b: Ball) {
  b.owner = b.from = -1;
  b.lock = 10;
  b.spin = 0;
  b.deadline = 0;
  b.passTo = -1;
  b.passTicks = 0;
}
function launch(s: Rally, p: Player, b: Ball) {
  const t = s.players[p.target],
    dx = t.x - b.x,
    dz = t.z - b.z + p.aim * 3;
  const dist = Math.max(0.1, Math.hypot(dx, dz)),
    speed = 15 + p.power * 7,
    seconds = Math.max(0.07, dist / speed);
  const spin = p.style === 3 ? side(p.i) * 12 : 0;
  Object.assign(b, {
    owner: -1,
    from: p.i,
    released: s.tick,
    vx: (speed * dx) / dist,
    vz: (speed * dz) / dist - spin * seconds * 0.5,
    spin,
    vy: ((p.style === 1 ? 0.62 : 1.36) - b.y) / seconds + 5 * seconds,
    deadline: 0,
  });
  cue(s, "Throw");
}
function move(s: Rally, p: Player, u: Input) {
  if (p.out) return;
  const held = carrying(s, p.i);
  if (p.jump) p.jump--;
  if (p.safe) p.safe--;
  if (p.recovery) p.recovery--;
  if (p.left && !--p.left) {
    if (p.action === "throw" && held) {
      Object.assign(held, hand(p));
      launch(s, p, held);
      p.recovery = 17;
    }
    stop(p);
  }
  const rivals = s.players.filter((t) => !t.out && side(t.i) !== side(p.i));
  if (!rivals.length) return;
  if (p.action !== "throw") {
    if (u.target === -2) p.target = rivals.find((t) => t.i !== p.target)?.i ?? p.target;
    if (rivals.some((t) => t.i === u.target)) p.target = u.target;
    if (!rivals.some((t) => t.i === p.target) || p.target < 0)
      p.target = rivals.sort((a, b) => distance(a, p) - distance(b, p))[0].i;
    p.aim = u.aim;
  }
  const t = s.players[p.target],
    delta = Math.atan2(t.x - p.x, t.z - p.z + p.aim * 3) - p.yaw;
  p.yaw += clamp(Math.atan2(Math.sin(delta), Math.cos(delta)), -0.19, 0.19);
  const m = Math.hypot(u.x, u.z);
  if (u.cancel && p.action === "load") stop(p);
  if (!p.recovery && !p.left) {
    const mate = s.players[p.i ^ 1];
    if (u.pass && held && !mate.out && !carrying(s, mate.i) && !s.balls.some((b) => b.passTo === mate.i)) {
      held.owner = -1;
      held.passTo = mate.i;
      held.passTicks = Math.max(5, Math.ceil(distance(p, mate) * 4));
      p.recovery = 14;
      stop(p);
      cue(s, "Pass");
    } else if (u.catch && held) {
      p.action = "block";
      p.left = 15;
      p.recovery = 36;
    } else if ((u.fire || u.charge) && held && !u.cancel) {
      p.safe = 0;
      if (u.fire) {
        p.action = "throw";
        p.left = releaseTicks(p);
        p.style = u.style;
        if (u.style === 2) p.jump = 22;
      } else {
        p.style = u.style;
        p.action = "load";
        p.power = Math.min(1, p.power + 1 / 32);
      }
    } else if (p.action === "load") stop(p);
    else if (u.catch && !held) {
      p.safe = 0;
      p.action = "catch";
      p.left = 13;
      p.recovery = 38;
    } else if (u.defend) {
      p.action = m > 0.25 ? "dodge" : "duck";
      p.left = m > 0.25 ? 12 : 28;
      p.recovery = 44;
      if (m > 0.25) {
        p.vx = (10 * u.x) / m;
        p.vz = (10 * u.z) / m;
      }
    }
  }
  if (p.action !== "dodge") {
    const speed = (p.action === "throw" ? 0 : p.action ? 2 : 6.6) / Math.max(1, m);
    p.vx += clamp(u.x * speed - p.vx, -0.86, 0.86);
    p.vz += clamp(u.z * speed - p.vz, -0.86, 0.86);
  }
  p.x = side(p.i) * clamp(side(p.i) * (p.x + p.vx / hz), 0.52, 9.5);
  p.z = clamp(p.z + p.vz / hz, -4.5, 4.5);
  p.stride += Math.hypot(p.vx, p.vz) / hz;
}
// Relative motion makes the same sweep work against running and diving targets.
export function sweep(a: Point, b: Point, c: Point, d: Point, r: number) {
  const x = a.x - c.x,
    y = a.y - c.y,
    z = a.z - c.z;
  const dx = b.x - d.x - x,
    dy = b.y - d.y - y,
    dz = b.z - d.z - z;
  const gap = x * x + y * y + z * z - r * r;
  if (gap <= 0) return 0;
  const dot = x * dx + y * dy + z * dz,
    v = dx * dx + dy * dy + dz * dz,
    disc = dot * dot - v * gap;
  if (dot >= 0 || disc < 0) return Infinity;
  return gap / (-dot + Math.sqrt(disc));
}
function volumes(p: Player) {
  const h = 1 - 0.64 * crouch(p);
  const v = [
    hand(p),
    local(p, 0, 1.81 * h, 0.08),
    local(p, 0, 1.13 * h, 0.05),
    ...[-1, 1].flatMap((k) => [local(p, 0.21 * k, 0.48 * h, 0), local(p, 0.43 * k, 1.28 * h, 0.18)]),
  ];
  for (const part of v.slice(1)) part.y += rise(p);
  return v;
}
function collect(s: Rally) {
  const taken = new Set<number>();
  const claims = s.balls
    .flatMap((b) =>
      b.passTo >= 0 || b.owner >= 0 || b.from >= 0 || b.lock || b.dead || b.y > 1
        ? []
        : s.players
            .filter((p) => !p.out && !p.left && !carrying(s, p.i))
            .map((p) => ({ b, p, d: distance(p, b) })),
    )
    .sort((a, b) => a.d - b.d || ((a.p.i + s.tick) % 4) - ((b.p.i + s.tick) % 4));
  for (const { b, p, d } of claims)
    if (d < 0.94 && b.owner < 0 && !taken.has(p.i)) {
      possess(s, b, p);
      taken.add(p.i);
      cue(s, "Pickup");
    }
}
function flight(s: Rally, old: Point[][]) {
  const events: { t: number; b: Ball; i: number; glove: boolean }[] = [];
  const now = s.players.map(volumes);
  const paths = s.balls.map((b) => {
    if (b.dead) {
      if (!--b.dead) {
        b.y = R;
        b.x = clamp(b.x, -9, 9);
        b.z = clamp(b.z, -4, 4);
        b.lock = 0;
      }
      return;
    }
    if (b.passTo >= 0) {
      const mate = s.players[b.passTo],
        target = hand(mate);
      if (mate.out || carrying(s, mate.i)) {
        loose(b);
        return;
      }
      for (const axis of ["x", "y", "z"] as const) b[axis] += (target[axis] - b[axis]) / b.passTicks;
      if (!--b.passTicks) {
        const limit = b.deadline;
        if (mate.action === "catch") stop(mate);
        possess(s, b, mate);
        b.deadline = limit;
      }
      return;
    }
    if (b.owner >= 0) {
      Object.assign(b, hand(s.players[b.owner]));
      return;
    }
    if (b.lock) b.lock--;
    b.vz += b.spin / hz;
    const a = point(b.x, b.y, b.z);
    if (b.y <= R && b.vy === 0 && b.from < 0) {
      b.vx *= 0.965;
      b.vz *= 0.965;
    } else b.vy -= 9.81 / hz;
    const end = point(b.x + b.vx / hz, b.y + b.vy / hz, b.z + b.vz / hz);
    if (end.y <= R && b.vy < 0)
      events.push({ b, i: -1, t: Math.max(0, (a.y - R) / (a.y - end.y)), glove: false });
    for (const [axis, limit] of [
      ["x", 10 - R],
      ["z", 5 - R],
    ] as const) {
      if (Math.abs(end[axis]) >= limit && Math.abs(end[axis]) > Math.abs(a[axis]))
        events.push({
          b,
          i: axis === "x" ? -2 : -3,
          t: Math.max(0, (Math.sign(end[axis]) * limit - a[axis]) / (end[axis] - a[axis])),
          glove: false,
        });
    }
    if (b.from >= 0)
      for (const p of s.players) {
        if (p.out || p.safe || side(p.i) === side(b.from)) continue;
        const face = b.vx * Math.sin(p.yaw) + b.vz * Math.cos(p.yaw) < -0.44 * Math.hypot(b.vx, b.vz);
        const ready =
          face && ((p.action === "catch" && !carrying(s, p.i)) || (p.action === "block" && !!carrying(s, p.i)));
        now[p.i].forEach((center, j) => {
          const t = sweep(
            a,
            end,
            old[p.i][j],
            center,
            R + [ready ? 0.37 : 0.12, 0.39, 0.35, 0.2, 0.18, 0.2, 0.18][j],
          );
          if (t <= 1) events.push({ t, b, i: p.i, glove: j === 0 && ready });
        });
      }
    Object.assign(b, end);
    return { a, end };
  });
  const resolved = new Set<number>(),
    eliminated = new Set<number>(),
    returns = new Set<number>();
  for (const { t, b, i, glove } of events.sort((a, b) => a.t - b.t || a.b.id - b.b.id || a.i - b.i)) {
    if (resolved.has(b.id)) continue;
    const { a, end } = paths[b.id]!;
    b.x = a.x + t * (end.x - a.x);
    b.z = a.z + t * (end.z - a.z);
    b.y = Math.max(R, a.y + t * (end.y - a.y));
    resolved.add(b.id);
    const from = b.from;
    if (i < 0) {
      if (from >= 0) loose(b);
      if (i !== -1 && b.y > R + 0.7) {
        b.dead = 60;
        b.vx = b.vy = b.vz = 0;
        cue(s, "Out of bounds");
        continue;
      }
      if (i === -1) {
        b.y = R;
        b.vy = Math.abs(b.vy) > 0.7 ? -b.vy * 0.52 : 0;
        b.vx *= 0.95;
        b.vz *= 0.95;
      } else if (i === -2) b.vx *= -0.51;
      else b.vz *= -0.51;
      continue;
    }
    const p = s.players[i],
      shooter = s.players[from];
    shooter.shots++;
    const shield = carrying(s, i);
    if (glove && p.action === "block" && shield) {
      loose(shield);
      loose(b);
      stop(p);
      shield.vz = 2;
      b.vx *= -0.38;
      b.vz *= -0.38;
      b.vy = 2;
      cue(s, "Blocked");
    } else if (glove && p.action === "catch" && !shield) {
      // Eligibility is determined before this tick’s eliminations, including reciprocal catches.
      stop(p);
      possess(s, b, p);
      p.catches++;
      eliminated.add(from);
      if (!s.sudden && s.players[i ^ 1].out) {
        returns.add(i ^ 1);
        p.saves++;
      }
      cue(s, "P" + (i + 1) + " caught it");
    } else {
      if (!eliminated.has(i)) shooter.hits++;
      eliminated.add(i);
      loose(b);
      b.vx *= -0.18;
      b.vz *= -0.18;
      b.vy = 1.7;
      cue(s, "P" + (i + 1) + " out");
    }
  }
  for (const b of s.balls)
    if (b.owner < 0) {
      b.vx *= 0.999;
      b.vz *= 0.999;
      b.y = Math.max(R, b.y);
    }
  for (const i of eliminated) {
    const p = s.players[i];
    p.out = true;
    p.jump = 0;
    stop(p);
    const held = carrying(s, i);
    if (held) loose(held);
  }
  for (const i of returns) {
    const p = s.players[i];
    Object.assign(p, { out: false, safe: 60, x: side(i) * 9, z: i % 2 ? 3 : -3, vx: 0, vz: 0, recovery: 0 });
    cue(s, "P" + (i + 1) + " returns");
  }
}
export function step(s: Rally, inputs: Input[]) {
  const old = s.players.map(volumes);
  s.tick++;
  for (const b of s.balls) {
    if (!b.deadline || s.tick < b.deadline) continue;
    const holder = s.players[b.owner >= 0 ? b.owner : b.passTo];
    if (b.owner >= 0 && ["block", "throw", "load"].includes(holder.action)) {
      if (holder.action === "throw") holder.recovery = Math.max(holder.jump, 17) + 1;
      stop(holder);
    }
    loose(b);
    Object.assign(b, point(-side(holder.i) * 0.53, R, clamp(b.z, -4, 4)), {
      vx: -side(holder.i) * 3,
      vz: 0,
      vy: 0,
      lock: 15,
    });
    cue(s, "Turnover");
  }
  s.players.forEach((p, i) => move(s, p, inputs[i] ?? input()));
  flight(s, old);
  collect(s);
}
export function clock() {
  let debt = 0;
  return (dt: number, tick: (behind: number) => void) => {
    debt += Math.min(0.25, dt) * hz;
    while (debt >= 1 - 1e-8) {
      debt--;
      tick((debt * 1000) / hz);
    }
  };
}
