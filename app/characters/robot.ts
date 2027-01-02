import { court, courtBall, courtKit, isCourtPlayer } from "./dodgeball";
import { bowlers, bowlingKit, isBowler, stripeBall } from "./bowling";
import { squad, isPlayer, kit } from "./penalties";
import { fighters, isFighter, dressFighter } from "./boxing";
import { buildKart, karts, isKart } from "./kart";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

const carbon = 0x211c1b;
const chalk = 0xfff9f1;
type XYZ = [number, number, number];
const sand = 0xba7955;
export const roster = {
  ...karts,
  ...fighters,
  ...squad,
  ...bowlers,
  ...court,
  racing: { name: "Racer", color: "#ffb800", number: "07" },
  boxing: { name: "Boxer", color: "#ff302e", number: "12" },
  football: { name: "Footballer", color: "#fff8ee", number: "10" },
  bowling: { name: "Bowler", color: "#ffa85a", number: "03" },
  dodgeball: { name: "Dodgeball", color: "#d6ad89", number: "24" },
  wave: { name: "Mascot", color: "#ffb800", number: "07" },
};
export type Sport = keyof typeof roster;
export const sports = Object.keys(roster) as Sport[];
export function forRoster<T>(create: (sport: Sport) => T) {
  return Object.fromEntries(sports.map((s) => [s, create(s)])) as Record<Sport, T>;
}

export function buildRobot(sport: Sport) {
  const root = new THREE.Group();
  root.name = roster[sport].name;
  const accent = new THREE.MeshStandardMaterial({
    color: roster[sport].color,
    roughness: 0.42,
    metalness: 0.06,
  });
  const player = isPlayer(sport) ? sport : null;
  const bowler = isBowler(sport) ? sport : null;
  const courtPlayer = isCourtPlayer(sport) ? sport : null;
  const uniform = roster[sport];
  const suit = "suit" in uniform
    ? uniform.suit
    : isKart(sport)
      ? {
          bolt: chalk,
          inferno: 0x423d3d,
          ghost: 0x158dba,
          diesel: 0x175453,
          carbon: 0x7771aa,
          copper: 0xffe4b9,
        }[sport]
      : chalk;
  const eyes: THREE.Mesh[] = [];
  type Surface = number | typeof accent;
  const plastics = new Map<number, THREE.MeshStandardMaterial>();
  function plastic(color: Surface) {
    if (typeof color !== "number") return color;
    if (!plastics.has(color)) {
      plastics.set(color, new THREE.MeshStandardMaterial({ color, roughness: 0.42, metalness: 0.06 }));
    }
    return plastics.get(color)!;
  }
  function part(parent: THREE.Object3D, geometry: THREE.BufferGeometry, color: Surface, at: XYZ) {
    const mesh = new THREE.Mesh(geometry, plastic(color));
    mesh.position.set(...at);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }
  function shell(parent: THREE.Object3D, size: XYZ, at: XYZ, color: Surface, bevel = 0.05) {
    return part(parent, new RoundedBoxGeometry(...size, 3, bevel), color, at);
  }
  function cap(parent: THREE.Object3D, radius: number, length: number, at: XYZ, color: Surface) {
    const button = part(parent, new THREE.CylinderGeometry(radius, radius, length, 24), color, at);
    button.rotation.z = Math.PI / 2;
    return button;
  }
  function pivot(parent: THREE.Object3D, name: string, at: XYZ) {
    const group = new THREE.Group();
    group.name = name;
    group.position.set(...at);

    parent.add(group);
    return group;
  }
  function decal(parent: THREE.Object3D) {
    const canvas = typeof document === "undefined" ? new OffscreenCanvas(256,144) : document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 144;
    const brush = canvas.getContext("2d") as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
    brush.font = "900 109px sans-serif";
    brush.fillStyle = "#24211e";
    brush.textAlign = "center";
    brush.textBaseline = "middle";

    const texture = new THREE.CanvasTexture(canvas);
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.34, 0.19125),
      new THREE.MeshBasicMaterial({ map: texture, transparent: true }),
    );
    mesh.position.set(0, -0.014, 0.288);
    parent.add(mesh);
    return {
      numberMaterial: mesh.material,
      setNumber: (number: string) => {
        brush.clearRect(0, 0, 256, 144);
        brush.fillText(number, 128, 80);
        texture.needsUpdate = true;
      },
    };
  }

  const athlete = pivot(root, "Hips", [0, 1.055, 0]);
  const body = pivot(athlete, "Waist", [0, 0.52, 0]);
  shell(athlete, [0.67, 0.28, 0.433], [0, 0.08, 0], carbon, 0.082);
  shell(body, [0.93, 0.7, 0.52], [0, 0.028, 0], suit, 0.134);
  shell(body, [0.78, 0.245, 0.075], [0, 0.177, 0.247], accent, 0.068);
  shell(body, [0.42, 0.222, 0.062], [0, -0.014, 0.253], chalk, 0.038);
  const { setNumber, numberMaterial } = decal(body);
  setNumber(roster[sport].number);
  shell(body, [0.51, 0.062, 0.058], [0, -0.202, 0.254], carbon, 0.019);
  shell(body, [0.29, 0.137, 0.31], [0, 0.429, 0], carbon, 0.044);

  const head = pivot(body, "Head", [0, 0.8, 0]);
  head.scale.setScalar(1.18);
  const glow = new THREE.MeshBasicMaterial({ color: 0xfff9ed });
  shell(head, [0.83, 0.602, 0.676], [0, 0, 0], accent, 0.198);
  shell(head, [0.752, 0.336, 0.119], [0, -0.02, 0.314], carbon, 0.116);
  shell(head, [0.535, 0.185, 0.05], [0, -0.02, 0.369], 0x1b1716, 0.068);
  shell(head, [0.356, 0.048, 0.041], [0, 0.119, 0.36], chalk, 0.019);
  for (const side of [-1, 1]) {
    const eye: THREE.Mesh = shell(head, [0.064, 0.118, 0.036], [side * 0.107, -0.002, 0.395], chalk, 0.018);
    eye.name = side < 0 ? "RightEye" : "LeftEye";
    eye.material = glow;
    eyes.push(eye);
    cap(head, 0.142, 0.072, [side * 0.397, -0.015, 0], carbon);
    cap(head, 0.077, 0.084, [side * 0.426, -0.015, 0], chalk);
    cap(head, 0.029, 0.086, [side * 0.448, -0.015, 0], accent);
  }

  function limbs(side: number) {
    const prefix = side === -1 ? "Right" : "Left";
    const shoulder = pivot(body, prefix + "Shoulder", [side * 0.52, 0.24, 0]);
    cap(shoulder, 0.125, 0.2, [0, 0, 0], carbon);
    shell(shoulder, [0.235, 0.28, 0.24], [0, -0.182, 0], suit, 0.065);
    const elbow = pivot(shoulder, prefix + "Elbow", [0, -0.344, 0]);
    cap(elbow, 0.105, 0.216, [0, 0, 0], carbon);
    shell(elbow, [0.228, 0.28, 0.224], [0, -0.183, 0], accent, 0.068);
    const hand = pivot(elbow, prefix + "Wrist", [0, -0.347, 0]);

    const glove = pivot(hand, prefix + "Glove", [0, 0, 0]);
    shell(glove, [0.46, 0.52, 0.5], [0, -0.15, 0], accent, 0.19);
    shell(glove, [0.39, 0.14, 0.39], [0, 0.083, 0], carbon, 0.044);
    shell(glove, [0.38, 0.05, 0.388], [0, 0.054, 0], chalk, 0.018);
    shell(glove, [0.19, 0.3, 0.22], [-side * 0.164, -0.085, 0.16], accent, 0.094);

    const palm = shell(hand, [0.24, 0.226, 0.22], [0, -0.056, 0.017], carbon, 0.086);
    const upper = pivot(athlete, prefix + "Hip", [side * 0.225, -0.1, 0]);
    shell(upper, [0.31, 0.45, 0.32], [0, -0.254, 0], carbon, 0.083);
    const lower = pivot(upper, prefix + "Knee", [0, -0.5, 0]);
    cap(lower, 0.133, 0.26, [0, 0, 0], sand);
    shell(lower, [0.263, 0.36, 0.28], [0, -0.23, 0.02], chalk, 0.073);
    shell(lower, [0.193, 0.096, 0.067], [0, -0.17, 0.146], accent, 0.023);
    const foot = pivot(lower, prefix + "Ankle", [0, -0.431, 0]);
    shell(foot, [0.315, 0.132, 0.5], [0, -0.017, 0.095], carbon, 0.045);
    shell(foot, [0.292, 0.143, 0.431], [0, 0.048, 0.1], chalk, 0.058);
    shell(foot, [0.246, 0.039, 0.077], [0, 0.078, 0.287], accent, 0.014);
    return { side, shoulder, elbow, hand, glove, palm, upper, lower, foot };
  }
  const right = limbs(-1),
    left = limbs(1);
  const fingers = pivot(right.hand, "OpenHand", [0, 0, 0]);
  for (let i = -1; i <= 1; i++) {
    shell(fingers, [0.068, 0.138, 0.126], [i * 0.076, -0.19, 0.014], carbon, 0.03);
  }
  shell(fingers, [0.1, 0.155, 0.14], [0.136, -0.062, 0.06], carbon, 0.043).rotation.z = 0.43;

  const wheel = pivot(body, "Wheel", [0, 0.02, 0.66]);
  part(wheel, new THREE.TorusGeometry(0.52, 0.075, 14, 60), carbon, [0, 0, 0]);
  shell(wheel, [0.94, 0.09, 0.095], [0, 0, 0], carbon);
  shell(wheel, [0.094, 0.48, 0.09], [0, -0.25, 0], carbon);
  shell(wheel, [0.115, 0.158, 0.15], [0, 0.52, 0], accent);
  // Only allocate the detailed balls when a player equips them.
  const football = pivot(root, "Football", [0, 0, 0]);
  const bowling = pivot(root, "BowlingBall", [0, 0, 0]);
  const dodgeball = pivot(root, "DodgeballProp", [0, 0, 0]);
  function equipBall(gear: Sport | "none") {
    dodgeball.visible = gear === "dodgeball";
    if (dodgeball.visible && !dodgeball.children.length) {
      part(dodgeball, new THREE.SphereGeometry(0.35, 48, 32), courtPlayer ? court[courtPlayer].ball : 0xff302e, [0, 0, 0]);
      if (courtPlayer) courtBall(dodgeball, courtPlayer);
    }
    football.visible = gear === "football";
    bowling.visible = gear === "bowling";
    if (football.visible && !football.children.length) {
      part(football, new THREE.SphereGeometry(0.34, 48, 32), chalk, [0, 0, 0]);
      // Each icosahedron corner belongs to five faces. Draw its pentagon once.
      const ico = new THREE.IcosahedronGeometry(0.34, 0);
      const vertices = ico.attributes.position;
      const seen = new Set<string>();
      const patch = new THREE.CircleGeometry(0.127, 5);
      for (let i = 0; i < vertices.count; i++) {
        const point = new THREE.Vector3().fromBufferAttribute(vertices, i);
        const key = point.toArray().join();
        if (seen.has(key)) continue;
        seen.add(key);
        const spot = part(football, patch, carbon, point.toArray());
        spot.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), point.normalize());
      }
      ico.dispose();
    }
    if (bowling.visible && !bowling.children.length) {
      part(bowling, new THREE.SphereGeometry(0.35, 48, 32), bowler ? bowlers[bowler].ball : carbon, [0, 0, 0]);
      if (bowler) stripeBall(bowling, bowler);
      const hole = new THREE.SphereGeometry(0.046, 24, 16);
      for (const point of [
        [-0.08, -0.3, 0.16],
        [0.08, -0.3, 0.16],
        [0.01, -0.34, -0.025],
      ] as XYZ[]) {
        part(bowling, hole, 0x070605, point);
      }
    }
  }
  if (courtPlayer) courtKit(courtPlayer, head, body, [left, right], shell, accent);
  if (bowler) bowlingKit(bowler, head, body, [left, right], shell, accent);
  if (player) kit(player, head, body, [left, right], accent, shell);
  const fighter = isFighter(sport) ? sport : null;
  if (fighter)
    dressFighter(fighter, { head, hips: athlete, right: right.glove, left: left.glove, shell, accent });
  const kart = isKart(sport)
    ? buildKart(sport, { root, athlete, body, head, wheel, accent, numberMaterial })
    : null;
  const joints = [
    body,
    head,
    ...[right, left].flatMap((l) => [l.shoulder, l.elbow, l.hand, l.upper, l.lower, l.foot]),
  ];
  function dispose() {
    const materials = new Set<THREE.Material>();
    root.traverse((node) => {
      if (node instanceof THREE.Mesh) {
        node.geometry.dispose();
        if (node.material.map) node.material.map.dispose();
        materials.add(node.material);
      }
    });
    materials.forEach((m) => m.dispose());
  }
  return {
    root,
    kart,
    fighter,
    player,
    bowler,
    courtPlayer,
    athlete,
    body,
    head,
    eyes,
    wheel,
    football,
    bowling,
    dodgeball,
    fingers,
    equipBall,
    right,
    left,
    joints,
    accent,
    setNumber,
    dispose,
  };
}
export type Robot = ReturnType<typeof buildRobot>;
