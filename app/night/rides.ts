import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { courtBall } from "../characters/dodgeball";
import { bulbs } from "./marquee";
import { shadow } from "./stage";

type Point = [number, number, number];
const red = 0xee302b,
  honey = 0xffaf06,
  cream = 0xfff4da,
  sea = 0x109d95,
  ink = 0x292532;

function part(parent: T.Object3D, geo: T.BufferGeometry, color: number, pos: Point) {
  const mesh = new T.Mesh(geo, new T.MeshStandardMaterial({ color, roughness: 0.48 }));
  mesh.position.set(...pos);
  parent.add(mesh);
  return mesh;
}
function shell(parent: T.Object3D, size: Point, color: number, pos: Point, bevel = 0.08) {
  return part(parent, new RoundedBoxGeometry(...size, 2, bevel), color, pos);
}
function rod(parent: T.Object3D, color: number, pos: Point, r: number, height: number) {
  return part(parent, new T.CylinderGeometry(r, r, height, 16), color, pos);
}
function ring(parent: T.Object3D, color: number, pos: Point, r: number, width: number) {
  return part(parent, new T.TorusGeometry(r, width, 8, 64), color, pos);
}

// A football is the wheel's axle. One pentagon per vertex of the icosahedron.
function hub(parent: T.Group) {
  const ball = part(parent, new T.SphereGeometry(0.63, 32, 20), cream, [0, 0, 0.38]);
  const ico = new T.IcosahedronGeometry(0.63);
  const corners = ico.attributes.position;
  const seen = new Set<string>();
  for (let i = 0; i < corners.count; i++) {
    const v = new T.Vector3().fromBufferAttribute(corners, i);
    if (seen.has(v.toArray().join())) continue;
    seen.add(v.toArray().join());
    const patch = part(ball, new T.CircleGeometry(0.24, 5), ink, v.toArray());
    patch.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), v.normalize());
  }
  ico.dispose();
  ball.rotation.x = 0.28;
}

function wheel(park: T.Group) {
  const station = new T.Group();
  station.position.set(-8.8, 1.56, -0.3);
  station.rotation.y = 0.31;
  park.add(station);
  const legs = [-1, 1].map((s) => rod(station, red, [s * 0.86, 0, 0], 0.12, 1));
  const rim = new T.Group();
  station.add(rim);
  for (const z of [-0.18, 0.18]) ring(rim, honey, [0, 0, z], 2.38, 0.082);
  ring(rim, red, [0, 0, 0], 1.98, 0.05);
  const bulbsOnRim = bulbs(rim, 48, 0.06, (i) => {
    const a = (i * Math.PI) / 24;
    return [2.38 * Math.cos(a), 2.38 * Math.sin(a), 0.26];
  });
  hub(rim);
  const cabins = Array.from({ length: 8 }, (_, i) => {
    const arm = new T.Group();
    arm.rotation.z = (i * Math.PI) / 4;
    rim.add(arm);
    rod(arm, honey, [0, 1.2, 0], 0.054, 2.4);
    const cabin = new T.Group();
    cabin.position.set(0, 2.38, 0.24);
    arm.add(cabin);
    const paint = [red, sea, honey, sea][i % 4];
    shell(cabin, [0.77, 0.45, 0.6], paint, [0, -0.48, 0], 0.16);
    shell(cabin, [0.68, 0.33, 0.49], ink, [0, -0.22, 0], 0.09);
    shell(cabin, [0.77, 0.13, 0.61], paint, [0, -0.033, 0]);
    for (const side of [-1, 1]) shell(cabin, [0.07, 0.15, 0.04], cream, [0.105 * side, -0.215, 0.247]);
    return () => {
      cabin.rotation.z = -arm.rotation.z - rim.rotation.z;
    };
  });
  return {
    frame(t: number, lift: number) {
      station.position.y = 1.56 + lift;
      const h = station.position.y + 3.68;
      legs.forEach((leg) => {
        leg.position.y = -h / 2;
        leg.scale.y = Math.hypot(h, 1.72);
        leg.rotation.z = Math.atan2(leg.position.x * 2, h);
      });
      rim.rotation.z = t * -0.23;
      bulbsOnRim.frame(t);
      cabins.forEach((level) => level());
    },
    dispose: bulbsOnRim.dispose,
  };
}

function striker(park: T.Group) {
  const tower = new T.Group();
  tower.position.set(8.08, -3.66, -0.6);
  tower.rotation.y = -0.32;
  park.add(tower);
  const gauge = new T.Group();
  tower.add(gauge);
  shell(gauge, [1.05, 5.2, 0.58], red, [0, 2.6, 0]);
  shell(gauge, [0.72, 5, 0.16], ink, [0, 2.6, 0.31]);
  for (let i = 0; i < 8; i++) shell(gauge, [0.26, 0.065, 0.04], cream, [-0.2, 2.35 + i * 0.35, 0.4]);
  const puck = shell(tower, [1.22, 0.33, 0.94], honey, [0, 2, 0]);
  const glove = new T.Group();
  tower.add(glove);
  glove.position.y = 5.13;
  shell(glove, [1.25, 0.57, 1.23], ink, [0, 0.26, 0]);
  shell(glove, [1.29, 0.16, 1.27], cream, [0, 0.34, 0]);
  shell(glove, [1.86, 1.88, 1.64], red, [0.02, 1.42, 0], 0.73);
  shell(glove, [0.86, 1.21, 0.92], red, [-0.7, 1, 0.42], 0.39).rotation.z = 0.4;

  // Two pins beside the high striker, just inside the outer bend.
  const contour = [
    [0, 0],
    [0.32, 0],
    [0.48, 0.6],
    [0.45, 1.25],
    [0.23, 1.84],
    [0.21, 2.19],
    [0.31, 2.58],
    [0.28, 2.78],
    [0.18, 2.89],
    [0, 2.93],
  ];
  for (const side of [-1, 1]) {
    const profile = new T.SplineCurve(contour.map(([x, y]) => new T.Vector2(x, y)));
    const pin = part(park, new T.LatheGeometry(profile.getPoints(36), 24), cream, [
      8.83 + side * 0.46,
      -3.68,
      -0.15,
    ]);
    pin.rotation.z = -0.11 + side * 0.075;
    pin.scale.set(1.15, side === 1 ? 1.76 : 1.51, 1.15);
    for (const y of [1.98, 2.16]) rod(pin, red, [0, y, 0], 0.24, 0.11);
  }
  return (t: number, lift: number) => {
    gauge.scale.y = 1 + lift / 5.2;
    glove.position.y = 5.13 + lift;
    const phase = (t / 4.8 + 0.08) % 1;
    const jump = Math.max(0, Math.min(1, phase / 0.23));
    puck.position.y =
      (2 + 3 * (1 - (1 - jump) ** 3) - Math.min(3, Math.max(0, phase - 0.23) ** 2 * 24)) * gauge.scale.y;
    const hit = Math.max(0, phase - 0.22);
    glove.rotation.z = -0.12 - 0.26 * Math.sin(hit * 23) * Math.exp(-hit * 10);
  };
}

function balloon(park: T.Group) {
  const balloon = new T.Group();
  park.add(balloon);
  const ball = new T.Group();
  part(ball, new T.SphereGeometry(0.35, 32, 20), red, [0, 0, 0]);
  courtBall(ball, "ember");
  ball.scale.setScalar(1.98);
  balloon.add(ball);
  for (const s of [-1, 1]) rod(balloon, ink, [s * 0.25, -0.79, 0], 0.023, 0.59).rotation.z = -s * 0.24;
  shell(balloon, [0.53, 0.34, 0.49], honey, [0, -1.18, 0]);
  return (t: number, lift: number) => {
    balloon.position.set(10.72 + 0.23 * Math.sin(0.64 * t), 2.78 + lift + 0.23 * Math.cos(1.14 * t), -0.4);
    balloon.rotation.z = 0.13 * Math.sin(0.86 * t);
    ball.rotation.y = 0.38 * t;
  };
}

// Keep the two miniature rides below the sightline of the back straight.
function carousel(park: T.Group) {
  const deck = new T.Group();
  deck.position.set(-2.05, -3.68, 1.2);
  deck.scale.setScalar(.86);
  park.add(deck);
  shadow(park, -2.05, -3.7, 1.2, 3.1, 2.5);
  rod(deck, red, [0, .09, 0], .94, .16);
  rod(deck, honey, [0, .18, 0], .93, .05);
  rod(deck, honey, [0, .62, 0], .085, .9);
  const roof = new T.CylinderGeometry(.07, 1.05, .43, 24, 1, true).toNonIndexed();
  const stripes = [];
  for (let i = 0; i < roof.attributes.position.count; i++) {
    stripes.push(...new T.Color(Math.floor(i / 12) % 2 ? red : cream).toArray());
  }
  roof.setAttribute("color", new T.Float32BufferAttribute(stripes, 3));
  const canopy = new T.Mesh(roof, new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide }));
  canopy.position.y = 1.23;
  deck.add(canopy);
  rod(deck, honey, [0, 1, 0], 1.05, .08);
  part(deck, new T.SphereGeometry(.095, 12, 8), honey, [0, 1.5, 0]);
  const cars = [sea, red, honey, sea, red, honey].map((color, i) => {
    const seat = new T.Group();
    seat.rotation.y = i * Math.PI / 3;
    deck.add(seat);
    rod(seat, honey, [0, .6, .69], .025, .8);
    const bot = shell(seat, [.44, .34, .32], color, [0, .57, .69]);
    shell(bot, [.33, .18, .06], ink, [0, 0, .15], .03);
    for (const x of [-.08, .08]) shell(bot, [.04, .09, .03], cream, [x, 0, .19], .01);
    return bot;
  });
  return (t: number) => {
    deck.rotation.y = .65 * t;
    cars.forEach((car, i) => { car.position.y = .57 + .11 * Math.sin(t * 2 + i * Math.PI); });
  };
}

function pirateShip(park: T.Group) {
  const base = new T.Group();
  base.position.set(2.05, -3.68, 1.2);
  base.scale.setScalar(.86);
  park.add(base);
  shadow(park, 2.05, -3.7, 1.2, 3.5, 1.8);
  shell(base, [2.36, .13, .78], sea, [0, .07, 0]);
  for (const side of [-1, 1]) {
    rod(base, honey, [side * .46, .79, -.31], .065, 1.66).rotation.z = side * .59;
  }
  const swing = new T.Group();
  swing.position.y = 1.48;
  base.add(swing);
  for (const side of [-1, 1]) {
    rod(swing, red, [side * .34, -.44, 0], .043, 1.13).rotation.z = side * .66;
  }
  part(swing, new T.SphereGeometry(.15, 16, 12), red, [0, 0, .04]);
  const hull = new T.Shape();
  hull.moveTo(-1.04, -.68);
  hull.quadraticCurveTo(0, -1.12, 1.04, -.68);
  hull.bezierCurveTo(.9, -1.38, -.9, -1.38, -1.04, -.68);
  const boat = part(swing, new T.ExtrudeGeometry(hull, {
    depth: .46, bevelSize: .035, bevelThickness: .035, bevelSegments: 2,
  }), sea, [0, 0, -.23]);
  for (const x of [-.54, 0, .54]) {
    const porthole = rod(boat, cream, [x, -1.06 + x * x * .34, .5], .08, .04);
    porthole.rotation.x = Math.PI / 2;
  }
  return (t: number) => { swing.rotation.z = .72 * Math.sin(1.85 * t + .55); };
}

export function rides(park: T.Group) {
  const spin = carousel(park);
  const swing = pirateShip(park);
  const turn = wheel(park),
    punch = striker(park),
    fly = balloon(park);
  for (const x of [-8.8, 8.2]) shadow(park, x, -3.68, 0, 4.6, 3.7, 0.55);
  return {
    frame(t: number, lift: number) {
      spin(t);
      swing(t);
      turn.frame(t, lift);
      punch(t, lift);
      fly(t, lift);
    },
    dispose: turn.dispose,
  };
}
