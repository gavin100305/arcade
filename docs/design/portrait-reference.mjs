// Frozen source for the six approved WebP portraits. See character-direction.md.
// Rigid-part character study. Each joint is a pivot that can be posed independently.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

const carbon = 0x211c1b;
const chalk = 0xfff9f1;
const yellow = 0xffb800;
const red = 0xff302e;
const sand = 0xba7955;

const scene = new THREE.Scene();
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setSize(1500, 1500);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.04;
document.querySelector("#stage").append(renderer.domElement);


scene.add(new THREE.HemisphereLight(0xffffff, 0x846154, 1.68));
const key = new THREE.DirectionalLight(0xfff8eb, 2.45);
key.position.set(-4, 8, 5);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, { left: -7, right: 7, top: 5, bottom: -5, near: 0.1, far: 23 });
key.shadow.normalBias = 0.025;
scene.add(key);
const fill = new THREE.DirectionalLight(0xffe6c1, 1.4);
fill.position.set(4, 3, -5);
scene.add(fill);

const plastics = new Map();
function plastic(color) {
  if (!plastics.has(color)) {
    plastics.set(color, new THREE.MeshStandardMaterial({ color, roughness: 0.42, metalness: 0.06 }));
  }
  return plastics.get(color);
}
function part(parent, geometry, color, at) {
  const mesh = new THREE.Mesh(geometry, plastic(color));
  mesh.position.set(...at);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
function shell(parent, size, at, color, bevel = 0.05) {
  return part(parent, new RoundedBoxGeometry(...size, 3, bevel), color, at);
}
function cap(parent, radius, length, at, color) {
  const button = part(parent, new THREE.CylinderGeometry(radius, radius, length, 24), color, at);
  button.rotation.z = Math.PI / 2;
  return button;
}
function pivot(parent, name, at, rotation = [0, 0, 0]) {
  const group = new THREE.Group();
  group.name = name;
  group.position.set(...at);
  group.rotation.set(...rotation);
  parent.add(group);
  return group;
}
function decal(parent, number) {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 144;
  const brush = canvas.getContext("2d");
  brush.font = "900 109px sans-serif";
  brush.fillStyle = "#24211e";
  brush.textAlign = "center";
  brush.textBaseline = "middle";
  brush.fillText(number, 128, 80);
  const texture = new THREE.CanvasTexture(canvas);
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.34, 0.19125),
    new THREE.MeshBasicMaterial({ map: texture, transparent: true }),
  );
  mesh.position.set(0, -0.014, 0.288);
  parent.add(mesh);
}

function arm(body, side, accent, angle, bend, boxing) {
  const shoulder = pivot(body, "Shoulder", [side * 0.52, 0.24, 0], angle);
  cap(shoulder, 0.125, 0.2, [0, 0, 0], carbon);
  shell(shoulder, [0.235, 0.28, 0.24], [0, -0.182, 0], chalk, 0.065);
  const elbow = pivot(shoulder, "Elbow", [0, -0.344, 0], [bend, 0, 0]);
  cap(elbow, 0.105, 0.216, [0, 0, 0], carbon);
  shell(elbow, [0.228, 0.28, 0.224], [0, -0.183, 0], accent, 0.068);
  const hand = pivot(elbow, "Wrist", [0, -0.347, 0]);
  shell(
    hand,
    boxing ? [0.34, 0.32, 0.34] : [0.24, 0.226, 0.22],
    [0, -0.056, 0.017],
    boxing ? accent : carbon,
    0.086,
  );
  if (boxing) shell(hand, [0.23, 0.044, 0.257], [0, 0.064, 0], chalk, 0.019);
  return hand;
}

function leg(hips, side, accent, hip, knee, ankle) {
  const upper = pivot(hips, "Hip", [side * 0.225, -0.1, 0], hip);
  shell(upper, [0.31, 0.45, 0.32], [0, -0.254, 0], carbon, 0.083);
  const lower = pivot(upper, "Knee", [0, -0.5, 0], [knee, 0, 0]);
  cap(lower, 0.133, 0.26, [0, 0, 0], sand);
  shell(lower, [0.263, 0.36, 0.28], [0, -0.23, 0.02], chalk, 0.073);
  shell(lower, [0.193, 0.096, 0.067], [0, -0.17, 0.146], accent, 0.023);
  const foot = pivot(lower, "Ankle", [0, -0.431, 0], [ankle, 0, 0]);
  shell(foot, [0.315, 0.132, 0.5], [0, -0.017, 0.095], carbon, 0.045);
  shell(foot, [0.292, 0.143, 0.431], [0, 0.048, 0.1], chalk, 0.058);
  shell(foot, [0.246, 0.039, 0.077], [0, 0.078, 0.287], accent, 0.014);
}

function buildAthlete(x, number, accent, role, yaw) {
  const athlete = pivot(scene, "Athlete " + number, [x, 1.055, 0], [0, yaw, 0]);
  const body = pivot(athlete, "Waist", [0, 0.52, 0], [0, 0, role === "dodgeball" ? -0.073 : 0.021]);
  shell(athlete, [0.67, 0.28, 0.433], [0, 0.08, 0], carbon, 0.082);
  shell(body, [0.93, 0.7, 0.52], [0, 0.028, 0], chalk, 0.134);
  shell(body, [0.78, 0.245, 0.075], [0, 0.177, 0.247], accent, 0.068);
  shell(body, [0.42, 0.222, 0.062], [0, -0.014, 0.253], chalk, 0.038);
  decal(body, number);
  shell(body, [0.51, 0.062, 0.058], [0, -0.202, 0.254], carbon, 0.019);
  shell(body, [0.29, 0.137, 0.31], [0, 0.429, 0], carbon, 0.044);

  const head = pivot(body, "Head", [0, 0.73, 0], [0.005, role === "racing" ? 0.12 : -0.1, -0.045]);
  shell(head, [0.83, 0.602, 0.676], [0, 0, 0], accent, 0.198);
  shell(head, [0.752, 0.336, 0.119], [0, -0.02, 0.314], carbon, 0.116);
  shell(head, [0.535, 0.185, 0.05], [0, -0.02, 0.369], 0x1b1716, 0.068);
  shell(head, [0.356, 0.048, 0.041], [0, 0.119, 0.36], chalk, 0.019);
  for (const side of [-1, 1]) {
    shell(head, [0.064, 0.118, 0.036], [side * 0.107, -0.002, 0.395], chalk, 0.018);
    cap(head, 0.142, 0.072, [side * 0.397, -0.015, 0], carbon);
    cap(head, 0.077, 0.084, [side * 0.426, -0.015, 0], chalk);
    cap(head, 0.029, 0.086, [side * 0.448, -0.015, 0], accent);
  }

  leg(athlete, -1, accent, [-0.071, 0, -0.082], 0.14, -0.069);
  leg(athlete, 1, accent, [0.075, 0, 0.097], 0.051, -0.126);

  if (role === "boxing") {
    arm(body, -1, accent, [-0.6, -0.06, -0.31], -1.3, true);
    arm(body, 1, accent, [-0.76, 0.13, 0.31], -1.28, true);
  } else if (role === "dodgeball") {
    arm(body, -1, accent, [-0.23, 0, -0.24], -0.25, false);
    const wrist = arm(body, 1, accent, [-0.47, -0.12, 0.21], -0.93, false);
    part(wrist, new THREE.SphereGeometry(0.197, 28, 18), red, [0, -0.16, 0.109]);
  } else {
    arm(body, -1, accent, [-0.13, 0, -0.19], -0.33, false);
    arm(body, 1, accent, [0.1, 0, 0.21], -0.3, false);
  }
}

scene.background = null;
renderer.setClearColor(0, 0);
const lens = new THREE.PerspectiveCamera(30, 1, 0.1, 40);
lens.position.set(0, 2.1, 8.5);
lens.lookAt(0, 1.25, 0);
const rim = new THREE.DirectionalLight(0xffffff, 2.4);
rim.position.set(4, 4, -3);
scene.add(rim);
function ball(parent, r, color, at) {
  return part(parent, new THREE.SphereGeometry(r, 48, 32), color, at);
}
window.draw = (mode) => {
  const old = scene.children.find((x) => x.isGroup);
  if (old) scene.remove(old);
  const accent = {
    wave: yellow,
    racing: yellow,
    boxing: red,
    football: 0xfff8ee,
    bowling: 0xffa85a,
    dodgeball: 0xd6ad89,
  }[mode];
  buildAthlete(
    0,
    { wave: "07", boxing: "12", racing: "07", football: "10", bowling: "03", dodgeball: "24" }[mode],
    accent,
    "racing",
    0,
  );
  const bot = scene.children.find((x) => x.isGroup);
  const torso = bot.getObjectByName("Waist"),
    head = bot.getObjectByName("Head");
  const joints = (parent, key) => parent.children.filter((c) => c.name === key);
  const [a, b] = joints(torso, "Shoulder"),
    [l, r] = joints(bot, "Hip");
  const elbow = (joint) => joint.getObjectByName("Elbow");
  const hand = (joint) => joint.getObjectByName("Wrist");
  const legPose = (hip, x, y, z, bend) => {
    hip.rotation.set(x, y, z);
    hip.getObjectByName("Knee").rotation.x = bend;
  };
  head.scale.setScalar(1.18);
  head.position.y = 0.8;
  for (const side of [-1, 1]) {
    const eye = head.children.find((c) => Math.abs(c.position.x - side * 0.107) < 0.001);
    eye.material = new THREE.MeshBasicMaterial({ color: 0xfff9ed });
  }
  if (mode === "wave") {
    bot.rotation.set(-0.05, 0.47, -0.23);
    head.rotation.set(0.02, -0.1, 0.13);
    a.rotation.set(-0.38, 0, -2.2);
    elbow(a).rotation.set(-0.19, 0, -0.57);
    b.rotation.set(0.45, 0, 0.92);
    elbow(b).rotation.x = -0.65;
    hand(a).scale.setScalar(1.27);
    const mitten = hand(a);
    for (let i = -1; i < 2; i++)
      shell(mitten, [0.068, 0.138, 0.126], [i * 0.076, -0.19, 0.014], carbon, 0.03);
    shell(mitten, [0.1, 0.155, 0.14], [0.136, -0.062, 0.06], carbon, 0.043).rotation.z = 0.43;
    legPose(l, -1.0, 0.1, -0.44, 0.45);
    legPose(r, 0.76, -0.31, 0.32, 0.72);
  } else if (mode === "boxing") {
    bot.rotation.set(-0.03, -0.46, 0.25);
    torso.rotation.y = -0.35;
    head.rotation.set(0.09, 0.25, -0.09);
    a.rotation.set(-1.19, 0.23, -0.3);
    elbow(a).rotation.x = -0.53;
    b.rotation.set(-0.72, -0.31, 0.59);
    elbow(b).rotation.x = -1.88;
    for (const joint of [a, b]) {
      const glove = hand(joint);
      glove.clear();
      shell(glove, [0.46, 0.52, 0.5], [0, -0.15, 0], red, 0.19);
      shell(glove, [0.39, 0.14, 0.39], [0, 0.083, 0], carbon, 0.044);
      shell(glove, [0.38, 0.05, 0.388], [0, 0.054, 0], chalk, 0.018);
      shell(glove, [0.19, 0.3, 0.22], [joint === a ? 0.164 : -0.164, -0.085, 0.16], red, 0.094);
    }
    legPose(l, -0.89, 0.04, -0.39, 0.77);
    legPose(r, 0.37, 0, 0.38, 0.3);
  } else if (mode === "racing") {
    bot.rotation.set(0.05, 0.38, -0.14);
    legPose(l, -0.5, 0.2, -0.15, 0.46);
    legPose(r, 0.1, 0, 0.17, 0.33);
    part(torso, new THREE.TorusGeometry(0.52, 0.075, 14, 60), carbon, [0, 0.02, 0.66]);
    shell(torso, [0.94, 0.09, 0.095], [0, 0.02, 0.66], carbon);
    shell(torso, [0.094, 0.48, 0.09], [0, -0.23, 0.66], carbon);
    shell(torso, [0.115, 0.158, 0.15], [0, 0.54, 0.66], yellow);
    for (const joint of [a, b]) {
      joint.rotation.set(-0.74, 0, 0);
      elbow(joint).rotation.x = -1.06;
    }
  } else if (mode === "football") {
    bot.rotation.set(-0.02, -0.34, 0.24);
    a.rotation.set(-0.29, 0, -1.15);
    b.rotation.set(0.2, 0, 1.18);
    legPose(l, 0.21, 0, -0.28, 0.24);
    legPose(r, -1.41, 0, 0.29, 0.16);
    const football = ball(bot, 0.34, chalk, [0.32, -0.02, 1.58]);
    const ico = new THREE.IcosahedronGeometry(0.34, 0);
    const positions = ico.attributes.position;
    for (let i = 0; i < positions.count; i++) {
      const p = new THREE.Vector3().fromBufferAttribute(positions, i);
      const spot = part(football, new THREE.CircleGeometry(0.127, 5), carbon, [...p]);
      spot.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), p.normalize());
    }
  } else {
    const bowling = mode === "bowling";
    bot.rotation.set(0, 0.4, -0.18);
    a.rotation.set(-0.35, 0, -0.45);
    b.rotation.set(-0.25, 0, 0.98);
    elbow(a).rotation.x = -1.57;
    legPose(l, -0.4, 0, -0.2, 0.36);
    legPose(r, 0.23, 0, 0.22, 0.61);
    if (!bowling) {
      a.rotation.set(-0.45, 0, -1.05);
      elbow(a).rotation.x = -1.19;
      bot.rotation.y = -0.27;
      b.rotation.set(0.23, 0, 0.47);
      legPose(l, -0.6, 0, -0.48, 0.37);
      legPose(r, 0.48, 0, 0.44, 0.52);
    }
    const orb = ball(hand(a), 0.35, bowling ? carbon : red, [0, -0.14, 0.34]);
    if (bowling)
      for (const p of [
        [-0.08, -0.3, 0.16],
        [0.08, -0.3, 0.16],
        [0.01, -0.34, -0.025],
      ])
        ball(orb, 0.046, 0x070605, p);
  }
  renderer.render(scene, lens);
  return renderer.domElement.toDataURL();
};
