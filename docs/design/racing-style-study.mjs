// Source for the racing style frame. Render with Three.js 0.180.0.
import * as THREE from "three";

const ink = 0x171513;
const road = 0x353330;
const cream = 0xfaf9f7;
const sand = 0xd9b99b;
const yellow = 0xffe04b;
const red = 0xff5154;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x171615);
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(1440, 900);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.18;
document.querySelector("#frame").append(renderer.domElement);

const camera = new THREE.OrthographicCamera(-19.35, 19.35, 12.09375, -12.09375, .1, 160);
camera.position.set(12, 25, 27);
camera.lookAt(0, .65, .3);
const ambient = new THREE.HemisphereLight(0xfff7eb, 0x70645d, 2.0);
scene.add(ambient);
const key = new THREE.DirectionalLight(0xfff4e7, 3.1);
key.position.set(-9, 18, 3);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, { left: -20, right: 20, top: 17, bottom: -17, near: 1, far: 55 });
key.shadow.normalBias = .04;
scene.add(key);

function material(color) {
  return new THREE.MeshStandardMaterial({ color, roughness: .76 });
}
function mesh(geometry, color, parent = scene) {
  const object = new THREE.Mesh(geometry, material(color));
  object.castShadow = true;
  object.receiveShadow = true;
  parent.add(object);
  return object;
}
function box(color, size, position, parent = scene) {
  const object = mesh(new THREE.BoxGeometry(...size), color, parent);
  object.position.set(...position);
  return object;
}
function slab(width, depth, bevel, thickness, top, color) {
  const points = [
    [-width / 2 + bevel, -depth / 2], [width / 2 - bevel, -depth / 2],
    [width / 2, -depth / 2 + bevel], [width / 2, depth / 2 - bevel],
    [width / 2 - bevel, depth / 2], [-width / 2 + bevel, depth / 2],
    [-width / 2, depth / 2 - bevel], [-width / 2, -depth / 2 + bevel],
  ];
  const shape = new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, -z)));
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false });
  geometry.rotateX(-Math.PI / 2);
  const object = mesh(geometry, color);
  object.position.y = top - thickness;
}

box(0x1b1918, [160, .15, 160], [0, -1.62, 0]);
slab(30.2, 20.4, 1.4, .32, -1.04, 0x2b2723);
slab(30, 20.2, 1.4, .08, -.96, yellow);
slab(29.8, 20, 1.35, .96, 0, 0x423e39);

const track = new THREE.CatmullRomCurve3([
  [-10, 5.4], [-12, 3.1], [-12, -3.7], [-9, -6.7], [-4.3, -6.6],
  [-1.5, -3.4], [2.3, -3.3], [5.7, -6.5], [10.2, -6.4],
  [12, -3.2], [12, 2.8], [9.4, 5.7], [2.4, 5.6], [-5.6, 5.6],
].map(([x, z]) => new THREE.Vector3(x, 0, z)), true, "catmullrom", .42);

function trackPoint(t, offset, height) {
  const wrapped = (t + 1) % 1;
  const point = track.getPointAt(wrapped);
  const tangent = track.getTangentAt(wrapped);
  return new THREE.Vector3(point.x - tangent.z * offset, height, point.z + tangent.x * offset);
}
function strip(start, end, left, right, height, color, steps) {
  const positions = [];
  const indexes = [];
  for (let index = 0; index <= steps; index++) {
    const t = start + (end - start) * index / steps;
    positions.push(...trackPoint(t, left, height), ...trackPoint(t, right, height));
    const corner = index * 2;
    if (index) indexes.push(corner - 2, corner, corner - 1, corner - 1, corner, corner + 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indexes);
  geometry.computeVertexNormals();
  const object = mesh(geometry, color);
  object.material.side = THREE.DoubleSide;
  object.castShadow = false;
}
strip(0, 1, -1.9, 1.9, .025, ink, 240);
strip(0, 1, -1.73, 1.73, .04, road, 240);
for (const offset of [-1.64, 1.64]) {
  strip(0, 1, offset - .028, offset + .028, .05, cream, 216);
}
for (let index = 0; index < 112; index++) {
  const start = index / 112;
  const end = (index + 1) / 112;
  const color = index % 2 ? cream : red;
  strip(start, end, -1.95, -1.75, .08, color, 3);
  strip(start, end, 1.75, 1.95, .08, color, 3);
}
for (let index = 0; index < 92; index++) {
  const start = index / 92;
  strip(start, start + .004, -.018, .018, .055, 0x726b64, 2);
}
for (let row = 0; row < 2; row++) {
  for (let column = 0; column < 12; column++) {
    strip(.897 + row * .0031, .9001 + row * .0031, -1.62 + column * .27, -1.35 + column * .27,
      .06, (row + column) % 2 ? cream : ink, 2);
  }
}
function trackBox(t, offset, color, size, height) {
  const point = trackPoint(t, offset, height);
  const tangent = track.getTangentAt(t);
  const piece = box(color, size, [...point]);
  piece.rotation.y = Math.atan2(tangent.x, tangent.z);
  return piece;
}
for (let index = 0; index < 31; index++) {
  const t = index / 31;
  trackBox(t, 2.2, ink, [.12, .33, .12], .22);
  trackBox(t, -2.14, 0x8c7767, [.12, .22, .12], .15);
}
for (const offset of [-2.1, 2.12]) {
  trackBox(.90, offset, ink, [.22, 1.94, .22], 1);
}
trackBox(.90, 0, ink, [4.54, .35, .46], 1.92);
for (const offset of [-.62, -.31, 0, .31, .62]) {
  trackBox(.90, offset, yellow, [.13, .1, .08], 1.79);
}

// A compact grandstand and pit wall frame the course without blocking it.
for (let step = 0; step < 5; step++) {
  box(step % 2 ? 0x816c59 : sand, [7.2, .17 + step * .18, .30],
    [-3.0, (.17 + step * .18) / 2, -.08 - step * .33]);
}
for (const x of [-6.8, .8]) {
  box(ink, [.22, .77, 1.83], [x, .385, -.74]);
}
for (let index = 0; index < 9; index++) {
  box(index % 3 ? cream : yellow, [.69, .23, .26], [index * .76 - 5.96, .13, 3.05]);
}
for (const x of [5.9, 7.4, 8.9]) {
  box(ink, [1.22, .11, 1.4], [x, .07, -1.03]);
  box(0x65534a, [1.02, .48, 1.16], [x, .28, -1.04]);
  box(x === 7.4 ? red : sand, [1.15, .09, 1.30], [x, .56, -1.04]);
}
for (const x of [-13.3, 13.3]) {
  for (const z of [-8.05, 8.05]) {
    box(ink, [.27, 1.8, .27], [x, .9, z]);
    box(cream, [.75, .18, .38], [x, 1.83, z]);
  }
}
function car(t, lane, color, number) {
  const root = new THREE.Group();
  const point = trackPoint(t, lane, .06);
  root.position.set(...point);
  const tangent = track.getTangentAt(t);
  root.rotation.y = Math.atan2(tangent.x, tangent.z);
  scene.add(root);

  box(ink, [.99, .18, 1.74], [0, .25, 0], root);
  const outline = [[-.50, -.79], [.50, -.79], [.51, .40], [.37, .82], [-.37, .82], [-.51, .40]];
  const bodyShape = new THREE.Shape(outline.map(([x, z]) => new THREE.Vector2(x, -z)));
  const body = new THREE.ExtrudeGeometry(bodyShape, { depth: .22, bevelEnabled: true, bevelSegments: 1, bevelSize: .045, bevelThickness: .034 });
  body.rotateX(-Math.PI / 2);
  mesh(body, color, root).position.y = .30;
  box(0x302b28, [.66, .20, .71], [0, .58, -.16], root);
  box(color, [.57, .05, .49], [0, .705, -.20], root);
  box(ink, [1.09, .06, .18], [0, .63, -.72], root);
  for (const x of [-.45, .45]) {
    for (const z of [-.52, .51]) {
      const tire = mesh(new THREE.CylinderGeometry(.21, .21, .21, 14), ink, root);
      tire.rotation.z = Math.PI / 2;
      tire.position.set(x, .21, z);
    }
    box(cream, [.2, .08, .045], [x * .63, .41, .85], root);
  }

  const label = document.createElement("canvas");
  label.width = 128;
  label.height = 96;
  const pen = label.getContext("2d");
  pen.fillStyle = number === "07" ? "#FFE04B" : "#111010";
  pen.fillRect(6, 8, 116, 80);
  pen.fillStyle = number === "07" ? "#111010" : "#FAF9F7";
  pen.font = "bold 59px system-ui";
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  pen.fillText(number, 64, 47);
  const texture = new THREE.CanvasTexture(label);
  texture.colorSpace = THREE.SRGBColorSpace;
  const plate = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture }));
  plate.position.y = 1.22;
  plate.scale.set(.92, .69, 1);
  root.add(plate);
}
car(.923, -.45, yellow, "07");
car(.865, .61, red, "12");
car(.22, -.63, sand, "24");
car(.17, .52, cream, "31");
renderer.render(scene, camera);
