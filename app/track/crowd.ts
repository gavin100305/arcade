import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { buildRobot } from "../characters/robot";
import { defaults, pose } from "../characters/pose";
import { ink, white, red, yellow, blue, V, Y } from "./kit";

export type Fan = {
  feet: T.Vector3;
  facing: T.Quaternion;
  phase: number;
  scale: number;
  color: number;
  both: boolean;
  mascot: boolean;
};
export const jerseys = [red, blue, yellow, white, 0x16cead, 0xff7648, 0xaa75f9];

// Bake the fixed parts once. Helmets use instance colours, while the two arms
// rotate independently around their shoulder sockets.
function part(color: number, x: number, y: number, z: number, w: number, h: number, d: number, round = false) {
  const shape = round
    ? new RoundedBoxGeometry(w, h, d, 1, Math.min(w, h, d) * 0.26)
    : new T.BoxGeometry(w, h, d).toNonIndexed();
  shape.translate(x, y, z);
  const c = new T.Color(color);
  const colors = new T.Float32BufferAttribute(new Float32Array(shape.attributes.position.count * 3), 3);
  for (let i = 0; i < colors.count; i++) colors.setXYZ(i, c.r, c.g, c.b);
  shape.setAttribute("color", colors);
  return shape;
}
export function crowd(scene: T.Scene, sections: Fan[][]) {
  const shell = mergeGeometries([
    part(0xffffff, 0, 1.72, 0, 1.14, 0.87, 0.88, true),
    part(0xffffff, 0, 0.85, 0.34, 0.55, 0.22, 0.045),
    part(0xffffff, 0, 0.79, 0, 0.91, 0.23, 0.43),
  ]);
  const body = mergeGeometries([
    part(white, 0, 0.88, 0, 0.78, 0.65, 0.63, true),
    part(ink, 0, 0.636, 0.325, 0.39, 0.065, 0.045),
    part(ink, 0, 1.24, 0, 0.38, 0.23, 0.38),
    part(0x101522, 0, 1.71, 0.397, 1.025, 0.57, 0.25, true),
    ...[-1, 1].flatMap((s) => [
      part(0xffffff, s * 0.177, 1.73, 0.53, 0.095, 0.254, 0.04),
      part(ink, s * 0.45, 1.04, 0.12, 0.25, 0.23, 0.29),
      part(ink, s * 0.57, 1.68, 0, 0.095, 0.37, 0.34),
      part(ink, s * 0.205, 0.4, 0, 0.22, 0.51, 0.24),
      part(white, s * 0.215, 0.155, 0.07, 0.33, 0.27, 0.51),
      part(ink, s * 0.215, 0.05, 0.07, 0.34, 0.1, 0.52),
    ]),
  ]);
  const arm = mergeGeometries([
    part(ink, 0, 0.28, 0, 0.155, 0.58, 0.17),
    part(white, 0, 0.42, 0, 0.24, 0.25, 0.25),
    part(ink, 0, 0.685, 0.02, 0.31, 0.32, 0.31, true),
  ]);
  const material = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.52 });
  const settings = defaults("wave");
  settings.motion = "Wave";
  settings.face = "Happy";
  const local = new T.Matrix4(),
    world = new T.Matrix4(),
    scale = new V(),
    pos = new V(),
    spin = new T.Quaternion();
  const axis = new V(0, 0, 1);
  const shadow = new T.CircleGeometry(1, 14).rotateX(-Math.PI / 2);
  const shade = new T.MeshBasicMaterial({ color: 0x071731, transparent: true, opacity: 0.37, depthWrite: false });
  const stands = sections.map((fans) => {
    const contacts = new T.InstancedMesh(shadow, shade, fans.length);
    fans.forEach(({ feet, facing, scale: size }, i) => {
      local.compose(pos.copy(feet).addScaledVector(Y, 0.022), facing, scale.set(0.6 * size, 1, 0.43 * size));
      contacts.setMatrixAt(i, local);
    });
    scene.add(contacts);
    const heroes = fans
      .filter((f) => f.mascot)
      .map((fan) => {
        const robot = buildRobot("wave");
        robot.root.scale.setScalar(0.79 * fan.scale);
        robot.root.quaternion.copy(fan.facing);
        robot.accent.color.setHex(fan.color);
        scene.add(robot.root);
        return { robot, fan };
      });
    const seats = fans.filter((f) => !f.mascot);
    const heads = new T.InstancedMesh(shell, material, seats.length);
    const bodies = new T.InstancedMesh(body, material, seats.length);
    const arms = new T.InstancedMesh(arm, material, seats.length * 2);
    seats.forEach((fan, i) => heads.setColorAt(i, new T.Color(fan.color)));
    const meshes = [heads, bodies, arms];
    for (const mesh of meshes) mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    scene.add(...meshes);
    function cheer(time: number, intensity = 0) {
      for (const { robot, fan } of heroes) {
        robot.root.position.copy(fan.feet);
        pose(robot, settings, time + fan.phase);
      }
      seats.forEach(({ feet, facing, phase, scale: size, both }, i) => {
        const t = time * (4.7 + phase * 0.24) + phase;
        const jump = Math.max(0, Math.sin(t)) ** 2 * (0.23 + 0.42 * intensity);
        world.compose(pos.copy(feet).addScaledVector(Y, jump), facing, scale.setScalar(size));
        heads.setMatrixAt(i, world);
        bodies.setMatrixAt(i, world);
        for (let j = 0; j < 2; j++) {
          const side = j ? 1 : -1;
          const raised = both || j === i % 2;
          const angle = raised ? 0.53 + 0.17 * Math.sin(t + side * 0.45) : 2.74 + 0.24 * Math.cos(t) - 2.25 * intensity;
          local.makeRotationFromQuaternion(spin.setFromAxisAngle(axis, -side * angle));
          local.setPosition(0.53 * side, 1.05, 0.2);
          arms.setMatrixAt(i * 2 + j, local.premultiply(world));
        }
      });
      for (const mesh of meshes) mesh.instanceMatrix.needsUpdate = true;
    }
    cheer(0);
    const center = new T.Box3().setFromPoints(fans.map((f) => f.feet)).getCenter(new V());
    return { center, heroes, cheer };
  });
  return {
    update(time: number, camera: T.Camera, intensity = 0) {
      for (const stand of stands) {
        const nearby = camera.position.distanceToSquared(stand.center) < 145 ** 2;
        for (const { robot } of stand.heroes) robot.root.visible = nearby;
        if (nearby) stand.cheer(time, intensity);
      }
    },
    dispose() {
      for (const stand of stands)
        for (const { robot } of stand.heroes) {
          scene.remove(robot.root);
          robot.dispose();
        }
    },
  };
}
