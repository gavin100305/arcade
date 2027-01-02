import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { frame } from "./circuit";

export const V = T.Vector3;
export const red = 0xf44232,
  yellow = 0xffbd18,
  white = 0xfff9ec,
  ink = 0x19253e,
  blue = 0x1676cb;
export const Y = new V(0, 1, 0);
export const rotation = (yaw: number) => new T.Quaternion().setFromAxisAngle(Y, yaw);
export function basis(f: ReturnType<typeof frame>) {
  return new T.Quaternion().setFromRotationMatrix(
    new T.Matrix4().makeBasis(f.right, f.up, f.forward.clone().negate()),
  );
}
export type Brush = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
export function paint(w: number, h: number, draw: (ctx: Brush) => void) {
  const canvas = typeof document === "undefined" ? new OffscreenCanvas(w,h) : document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext("2d") as Brush);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}
export function kit(scene: T.Scene) {
  let seed = 573;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const shapes = {
    box: new T.BoxGeometry(),
    soft: new RoundedBoxGeometry(1, 1, 1, 1, 0.14),
    pole: new T.CylinderGeometry(0.5, 0.5, 1, 12),
    cone: new T.CylinderGeometry(0.28, 0.5, 1, 12),
    tip: new T.ConeGeometry(0.5, 1, 12),
    ball: new T.SphereGeometry(0.5, 12, 8),
    rock: new T.DodecahedronGeometry(0.5),
    leaf: new T.OctahedronGeometry(0.5),
  };
  type Shape = keyof typeof shapes;
  const batches = new Map<Shape, { matrix: T.Matrix4; color: number }[]>();
  function put(kind: Shape, color: number, p: T.Vector3, x: number, y: number, z: number, q = new T.Quaternion()) {
    const batch = batches.get(kind) ?? [];
    batch.push({ matrix: new T.Matrix4().compose(p, q, new V(x, y, z)), color });
    batches.set(kind, batch);
  }
  function beam(a: T.Vector3, b: T.Vector3, r: number, color: number) {
    const axis = b.clone().sub(a);
    put(
      "pole",
      color,
      a.clone().lerp(b, 0.5),
      r,
      axis.length(),
      r,
      new T.Quaternion().setFromUnitVectors(Y, axis.normalize()),
    );
  }
  function sign(map: T.Texture, p: T.Vector3, w: number, h: number, q: T.Quaternion) {
    const board = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map, side: T.DoubleSide }));
    board.position.copy(p);
    board.quaternion.copy(q);
    scene.add(board);
  }
  function finish(cellSize = 0, leafMaterial?: T.Material) {
    const mat = new T.MeshStandardMaterial({ roughness: 0.78 });
    for (const [kind, list] of batches) {
      // A mesh spanning the whole circuit never leaves the view frustum.
      // Split dense scenery only. Small batches stay in a single draw call.
      const groups = new Map<string, typeof list>();
      if (cellSize && list.length >= 450) {
        for (const item of list) {
          const e = item.matrix.elements;
          const key = Math.floor(e[12] / cellSize) + ":" + Math.floor(e[14] / cellSize);
          const group = groups.get(key);
          if (group) group.push(item);
          else groups.set(key, [item]);
        }
      } else groups.set("all", list);
      for (const group of groups.values()) {
        const mesh = new T.InstancedMesh(shapes[kind], kind === "leaf" && leafMaterial ? leafMaterial : mat, group.length);
        group.forEach(({ matrix, color }, i) => {
          mesh.setMatrixAt(i, matrix);
          mesh.setColorAt(i, new T.Color(color));
        });
        mesh.receiveShadow = mesh.castShadow = true;
        scene.add(mesh);
      }
    }
    batches.clear();
  }
  return { scene, rand, put, beam, sign, finish };
}
export type Kit = ReturnType<typeof kit>;
