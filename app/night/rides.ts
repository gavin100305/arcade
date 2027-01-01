import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { courtBall } from "../characters/dodgeball";
import { shadow } from "./stage";

type Point = [number, number, number];
const red = 0xee302b, honey = 0xffaf06, cream = 0xfff4da, sea = 0x109d95, ink = 0x292532;

function part(parent: T.Object3D, geo: T.BufferGeometry, color: number, pos: Point) {
  const mesh = new T.Mesh(geo, new T.MeshStandardMaterial({ color, roughness: .48 }));
  mesh.position.set(...pos);
  parent.add(mesh);
  return mesh;
}
function shell(parent: T.Object3D, size: Point, color: number, pos: Point, bevel = .08) {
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
  const ball = part(parent,new T.SphereGeometry(.63,32,20),cream,[0,0,.38]);
  const ico = new T.IcosahedronGeometry(.63);
  const corners = ico.attributes.position;
  const seen = new Set<string>();
  for (let i = 0; i < corners.count; i++) {
    const v = new T.Vector3().fromBufferAttribute(corners,i);
    if (seen.has(v.toArray().join())) continue;
    seen.add(v.toArray().join());
    const patch = part(ball,new T.CircleGeometry(.24,5),ink,v.toArray());
    patch.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),v.normalize());
  }
  ico.dispose();
  ball.rotation.x = .28;
}

function wheel(park: T.Group) {
  const station = new T.Group();
  station.position.set(-8.8,1.48,-.3);
  station.rotation.y = .31;
  park.add(station);
  for (const s of [-1,1]) {
    rod(station,red,[s*.86,-2.53,0],.12,5.56).rotation.z = s*.33;
  }
  const rim = new T.Group();
  station.add(rim);
  for (const z of [-.18,.18]) ring(rim,honey,[0,0,z],2.38,.082);
  ring(rim,red,[0,0,0],1.98,.05);
  hub(rim);
  const cabins = Array.from({length: 8}, (_,i) => {
    const arm = new T.Group();
    arm.rotation.z = i*Math.PI/4;
    rim.add(arm);
    rod(arm,honey,[0,1.2,0],.054,2.4);
    const cabin = new T.Group();
    cabin.position.set(0,2.38,.24);
    arm.add(cabin);
    const paint = [red,sea,honey,sea][i%4];
    shell(cabin,[.77,.45,.6],paint,[0,-.48,0],.16);
    shell(cabin,[.68,.33,.49],ink,[0,-.22,0],.09);
    shell(cabin,[.77,.13,.61],paint,[0,-.033,0]);
    for (const side of [-1,1]) shell(cabin,[.07,.15,.04],cream,[.105*side,-.215,.247]);
    return () => { cabin.rotation.z = -arm.rotation.z - rim.rotation.z; };
  });
  return (t: number) => {
    rim.rotation.z = t * -.23;
    cabins.forEach(level => level());
  };
}

function striker(park: T.Group) {
  const tower = new T.Group();
  tower.position.set(8.08,-3.66,-.6);
  tower.rotation.y = -.32;
  park.add(tower);
  shell(tower,[1.05,5.2,.58],red,[0,2.6,0]);
  shell(tower,[.72,5,.16],ink,[0,2.6,.31]);
  for (let i=0; i<8; i++) shell(tower,[.26,.065,.04],cream,[-.2,2.35+i*.35,.4]);
  const puck = shell(tower,[1.22,.33,.94],honey,[0,2,0]);
  const glove = new T.Group();
  tower.add(glove);
  glove.position.y = 5.13;
  shell(glove,[1.25,.57,1.23],ink,[0,.26,0]);
  shell(glove,[1.29,.16,1.27],cream,[0,.34,0]);
  shell(glove,[1.86,1.88,1.64],red,[.02,1.42,0],.73);
  shell(glove,[.86,1.21,.92],red,[-.7,1,.42],.39).rotation.z = .4;

  // Two pins beside the high striker, just inside the outer bend.
  const contour = [[0,0],[.32,0],[.48,.6],[.45,1.25],[.23,1.84],[.21,2.19],[.31,2.58],[.28,2.78],[.18,2.89],[0,2.93]];
  for (const side of [-1,1]) {
    const profile = new T.SplineCurve(contour.map(([x,y])=>new T.Vector2(x,y)));
    const pin = part(park,new T.LatheGeometry(profile.getPoints(36),24),cream,[9.18+side*.52,-2.16,-.2]);
    pin.rotation.z = -.09 + side*.15;
    pin.scale.setScalar(side===1 ? 1.28 : 1.03);
    for (const y of [1.98,2.16]) rod(pin,red,[0,y,0],.24,.11);
  }
  return (t: number) => {
    const phase = (t/4.8 + .08) % 1;
    const jump = Math.max(0,Math.min(1,phase/.23));
    puck.position.y = 2 + 3*(1 - (1-jump)**3) - Math.min(3, Math.max(0,phase-.23)**2 * 24);
    const hit = Math.max(0,phase-.22);
    glove.rotation.z = -.12 - .26 * Math.sin(hit * 23) * Math.exp(-hit * 10);
  };
}

function balloon(park: T.Group) {
  const balloon = new T.Group();
  park.add(balloon);
  const ball = new T.Group();
  part(ball,new T.SphereGeometry(.35,32,20),red,[0,0,0]);
  courtBall(ball,"ember");
  ball.scale.setScalar(1.98);
  balloon.add(ball);
  for (const s of [-1,1]) rod(balloon,ink,[s*.25,-.79,0],.023,.59).rotation.z = -s*.24;
  shell(balloon,[.53,.34,.49],honey,[0,-1.18,0]);
  return (t: number) => {
    balloon.position.set(10.95+.28*Math.sin(.64*t),2.78+.23*Math.cos(1.14*t),-.4);
    balloon.rotation.z = .13*Math.sin(.86*t);
    ball.rotation.y = .38*t;
  };
}

export function rides(park: T.Group) {
  const turn = wheel(park), punch = striker(park), fly = balloon(park);
  for (const x of [-8.8,8.2]) shadow(park,x,-3.68,0,4.6,3.7,.55);
  return (t: number) => { turn(t); punch(t); fly(t); };
}
