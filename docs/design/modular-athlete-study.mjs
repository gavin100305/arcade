// Rigid-part character study. Each joint is a pivot that can be posed independently.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

const carbon = 0x24211e;
const chalk = 0xf1e9da;
const yellow = 0xffdc46;
const red = 0xef5048;
const sand = 0xcaa480;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xece6da);
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(1440, 880);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
document.querySelector("#stage").append(renderer.domElement);

const camera = new THREE.OrthographicCamera(-5.75, 5.75, 3.514, -3.514, .1, 80);
camera.position.set(0, 4.25, 12);
camera.lookAt(0, 1.44, 0);
camera.zoom = 1.24;
camera.updateProjectionMatrix();

scene.add(new THREE.HemisphereLight(0xfff4e1, 0x95826e, 2.1));
const key = new THREE.DirectionalLight(0xfff8eb, 3.3);
key.position.set(-4, 8, 5);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, { left: -7, right: 7, top: 5, bottom: -5, near: .1, far: 23 });
key.shadow.normalBias = .025;
scene.add(key);
const fill = new THREE.DirectionalLight(0xffe6c1, 1.4);
fill.position.set(4, 3, -5);
scene.add(fill);

const plastics = new Map();
function plastic(color) {
  if (!plastics.has(color)) {
    plastics.set(color, new THREE.MeshStandardMaterial({ color, roughness: .69, metalness: .06 }));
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
function shell(parent, size, at, color, bevel = .05) {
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
    new THREE.PlaneGeometry(.34, .19125),
    new THREE.MeshBasicMaterial({ map: texture, transparent: true })
  );
  mesh.position.set(0, -.014, .288);
  parent.add(mesh);
}

function arm(body, side, accent, angle, bend, boxing) {
  const shoulder = pivot(body, "Shoulder", [side * .52, .24, 0], angle);
  cap(shoulder, .125, .20, [0, 0, 0], carbon);
  shell(shoulder, [.235, .28, .24], [0, -.182, 0], chalk, .065);
  const elbow = pivot(shoulder, "Elbow", [0, -.344, 0], [bend, 0, 0]);
  cap(elbow, .105, .216, [0, 0, 0], carbon);
  shell(elbow, [.228, .28, .224], [0, -.183, 0], accent, .068);
  const hand = pivot(elbow, "Wrist", [0, -.347, 0]);
  shell(hand, boxing ? [.34, .32, .34] : [.24, .226, .22], [0, -.056, .017], boxing ? accent : carbon, .086);
  if (boxing) shell(hand, [.23, .044, .257], [0, .064, 0], chalk, .019);
  return hand;
}

function leg(hips, side, accent, hip, knee, ankle) {
  const upper = pivot(hips, "Hip", [side * .225, -.10, 0], hip);
  shell(upper, [.31, .45, .32], [0, -.254, 0], carbon, .083);
  const lower = pivot(upper, "Knee", [0, -.50, 0], [knee, 0, 0]);
  cap(lower, .133, .26, [0, 0, 0], sand);
  shell(lower, [.263, .36, .28], [0, -.23, .02], chalk, .073);
  shell(lower, [.193, .096, .067], [0, -.17, .146], accent, .023);
  const foot = pivot(lower, "Ankle", [0, -.431, 0], [ankle, 0, 0]);
  shell(foot, [.315, .132, .5], [0, -.017, .095], carbon, .045);
  shell(foot, [.292, .143, .431], [0, .048, .10], chalk, .058);
  shell(foot, [.246, .039, .077], [0, .078, .287], accent, .014);
}

function buildAthlete(x, number, accent, role, yaw) {
  const athlete = pivot(scene, "Athlete " + number, [x, 1.055, 0], [0, yaw, 0]);
  const body = pivot(athlete, "Waist", [0, .52, 0], [0, 0, role === "dodgeball" ? -.073 : .021]);
  shell(athlete, [.67, .28, .433], [0, .08, 0], carbon, .082);
  shell(body, [.93, .70, .52], [0, .028, 0], chalk, .134);
  shell(body, [.78, .245, .075], [0, .177, .247], accent, .068);
  shell(body, [.42, .222, .062], [0, -.014, .253], chalk, .038);
  decal(body, number);
  shell(body, [.51, .062, .058], [0, -.202, .254], carbon, .019);
  shell(body, [.29, .137, .31], [0, .429, 0], carbon, .044);

  const head = pivot(body, "Head", [0, .73, 0], [.005, role === "racing" ? .12 : -.10, -.045]);
  shell(head, [.83, .602, .676], [0, 0, 0], accent, .198);
  shell(head, [.752, .336, .119], [0, -.02, .314], carbon, .116);
  shell(head, [.535, .185, .050], [0, -.020, .369], 0x37322a, .068);
  shell(head, [.356, .048, .041], [0, .119, .36], chalk, .019);
  for (const side of [-1, 1]) {
    shell(head, [.059, .098, .036], [side * .107, -.002, .395], chalk, .018);
    cap(head, .142, .072, [side * .397, -.015, 0], carbon);
    cap(head, .077, .084, [side * .426, -.015, 0], chalk);
    cap(head, .029, .086, [side * .448, -.015, 0], accent);
  }

  leg(athlete, -1, accent, [-.071, 0, -.082], .14, -.069);
  leg(athlete, 1, accent, [.075, 0, .097], .051, -.126);

  if (role === "boxing") {
    arm(body, -1, accent, [-.60, -.06, -.31], -1.3, true);
    arm(body, 1, accent, [-.76, .13, .31], -1.28, true);
  } else if (role === "dodgeball") {
    arm(body, -1, accent, [-.23, 0, -.24], -.25, false);
    const wrist = arm(body, 1, accent, [-.47, -.12, .21], -.93, false);
    part(wrist, new THREE.SphereGeometry(.197, 28, 18), red, [0, -.16, .109]);
  } else {
    arm(body, -1, accent, [-.13, 0, -.19], -.33, false);
    arm(body, 1, accent, [.10, 0, .21], -.30, false);
  }
}

const floor = shell(scene, [35, .15, 26], [0, -.196, 0], 0xe2d7c5, .06);
floor.castShadow = false;
buildAthlete(-2.61, "07", yellow, "racing", .36);
buildAthlete(0, "12", red, "boxing", .065);
buildAthlete(2.61, "24", sand, "dodgeball", -.38);
renderer.render(scene, camera);
