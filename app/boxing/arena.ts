import * as T from "three";
import { crowd, jerseys, type Fan } from "../track/crowd";
import { kit, paint, rotation, V, Y } from "../track/kit";
import {
  banner,
  blue,
  box,
  gold,
  ink,
  label,
  lit,
  red,
  ring,
  sign,
} from "./ring";

export function arena(scene: T.Scene) {
  const set = kit(scene),
    fans: Fan[] = [];
  scene.background = new T.Color(0x08091a);
  scene.fog = new T.FogExp2(0x090922, 0.05);
  const ropes = ring(scene);
  box(scene, 54, 0.2, 54, 0, -1.25, 0, 0x14172b);
  const polar = (a: number, r: number, y: number) =>
    new V(Math.sin(a) * r, y, Math.cos(a) * r);
  const ribbon = banner("ARCADE", "#fe4853");
  for (let row = 0; row < 12; row++) {
    const radius = 8 + row * 1.18,
      y = -1.15 + row * 0.66 + (row >= 6 ? 1.45 : 0);
    const n = Math.floor(radius * 5.5);
    for (let i = 0; i < n; i++) {
      const a = ((i + (row % 2) * 0.5) * 2 * Math.PI) / n,
        feet = polar(a, radius, y);
      if (Math.abs(feet.x) < (row === 0 ? 3.5 : 4.95)) continue;
      set.put(
        "box",
        0x1c203e,
        feet.clone().addScaledVector(Y, -0.48),
        1.23,
        0.94,
        1.35,
        rotation(a),
      );
      if (i % 16 === 0) continue;
      fans.push({
        feet,
        facing: rotation(a + Math.PI),
        phase: set.rand() * 7,
        scale: 0.56 + set.rand() * 0.19,
        both: set.rand() < 0.45,
        color: jerseys[Math.floor(set.rand() * jerseys.length)],
        mascot: false,
      });
    }
  }
  // A standing section below the bleachers follows each runway.
  for (const side of [-1, 1])
    for (const end of [-1, 1])
      for (let i = 0; i < 8; i++) {
        fans.push({
          feet: new V(side * 3.1, -1.15, end * (8.3 + i * 1.1)),
          facing: rotation((-side * Math.PI) / 2),
          phase: set.rand() * 7,
          scale: 0.75,
          both: true,
          color: jerseys[i % jerseys.length],
          mascot: false,
        });
      }
  for (let j = 0; j < 24; j++) {
    const a = (j * Math.PI) / 12;
    for (const [r, y] of [
      [14.4, 3.77],
      [21.8, 8.9],
    ]) {
      if (Math.abs(Math.sin(a)) < 0.01 && r < 20) continue;
      const p = polar(a, r, y);
      set.put("box", ink, p, r * 0.267, 1.34, 0.45, rotation(a));
      set.sign(
        ribbon,
        polar(a, r - 0.25, y),
        r * 0.26,
        1,
        rotation(a + Math.PI),
      );
    }
    for (let k = 0; k < 6; k++)
      set.put(
        "box",
        0xffffff,
        polar(a + (k - 2.5) * 0.029, 20.8, 10.2),
        0.46,
        0.36,
        0.45,
        rotation(a),
      );
  }
  const rig = new T.Group();
  scene.add(rig);
  rig.position.y = 3;
  const screens: T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial>[] = [];
  const board = paint(1024, 512, (c) => {
    c.fillStyle = "#161632";
    c.fillRect(0, 0, 1024, 512);
    for (let i = 0; i < 16; i++) {
      c.fillStyle = i < 8 ? "#dc243c" : "#214fc5";
      c.fillRect(i * 64, 0, 61, 512);
    }
    c.fillStyle = "#131329";
    c.fillRect(0, 65, 1024, 382);
    label(c, "★   A R C A D E   ★", 512, 152, 61, "#ffc831");
    label(c, "FIGHT NIGHT", 512, 299, 142);
  });
  for (let i = 0; i < 4; i++) {
    const wall = new T.Group();
    rig.add(wall);
    wall.rotation.y = (i * Math.PI) / 2;
    box(wall, 5.6, 3, 0.26, 0, 8, 2.64, ink);
    screens.push(sign(wall, board, 5.35, 2.7, 8, 2.78));
    for (const y of [6.5, 9.5])
      box(wall, 5.6, 0.08, 0.32, 0, y, 2.64, lit(i % 2 ? blue : red));
  }
  for (const s of [-1, 1]) {
    const wing = new T.Group();
    wing.rotation.y = s === 1 ? Math.PI : 0;
    scene.add(wing);
    const color = lit(s === 1 ? blue : red);
    for (const x of [-1, 1]) {
      box(wing, 0.22, 7.6, 12, 3.93 * x, 2.6, -13.25, ink);
      for (let k = 0; k < 8; k++)
        box(wing, 0.08, 0.055, 11, 3.8 * x, 0.85 + k * 0.65, -13, color);
    }
    box(wing, 5.1, 0.05, 13, 0, -1.15, -12.7, 0x252640);
    for (const x of [-1, 1]) {
      box(wing, 0.14, 0.04, 13, 2.27 * x, -1.11, -12.7, color);
      box(wing, 0.2, 1.18, 11, 2.53 * x, -0.56, -12, ink);
      box(wing, 0.22, 0.05, 11, 2.53 * x, 0.04, -12, color);
      for (let k = 0; k < 7; k++)
        box(
          wing,
          0.16,
          4.8,
          0.22,
          x * 2.46,
          1.24,
          -17 - k * 0.6,
          k % 2 ? lit(gold) : color,
        );
    }
    for (let k = 0; k < 7; k++)
      box(
        wing,
        5,
        0.14,
        0.22,
        0,
        3.6,
        -17 - k * 0.6,
        k % 2 ? lit(gold) : color,
      );
    box(wing, 5.3, 5, 0.1, 0, 1.25, -21, 0x060719);
    sign(wing, ribbon, 6.4, 1, 4.23, -17);
  }
  // Commentary desks on the two sides clear of the walkways.
  for (const s of [-1, 1]) {
    const desk = new T.Group();
    desk.rotation.y = (s * Math.PI) / 2;
    scene.add(desk);
    box(desk, 4.7, 0.8, 0.76, 0, -0.75, 5.66, ink, 0.06);
    box(desk, 4.8, 0.07, 0.88, 0, -0.32, 5.66, 0x364975, 0.03);
    sign(desk, ribbon, 4.6, 0.57, -0.74, 6.05);
    for (const x of [-1.48, 0, 1.48]) {
      box(desk, 0.68, 0.41, 0.075, x, -0.09, 5.72, 0x090819, 0.025).rotation.x =
        -0.24;
      box(desk, 0.59, 0.31, 0.025, x, -0.08, 5.77, lit(0x638fed)).rotation.x =
        -0.24;
      fans.push({
        feet: new V(s * 6.52, -1.14, -s * x),
        facing: rotation((-s * Math.PI) / 2),
        phase: 0,
        scale: 0.68,
        both: false,
        color: 0x394670,
        mascot: false,
      });
    }
  }
  set.finish();
  const audience = crowd(scene, [fans]);
  const key = new T.SpotLight(0xfff5e2, 530, 24, 0.71, 0.68, 1.65);
  key.position.set(0, 10, 0);
  scene.add(key, new T.HemisphereLight(0xc2ceff, 0xa687ff, 0.61));
  const fill = new T.DirectionalLight(0xfff2d8, 0.65);
  fill.position.set(4, 7, 5);
  scene.add(fill);
  const halo = paint(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, "white");
    g.addColorStop(0.18, "#ffffff77");
    g.addColorStop(1, "#ffffff00");
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  });
  function glow(p: T.Vector3, size: number) {
    const sprite = new T.Sprite(
      new T.SpriteMaterial({
        map: halo,
        blending: T.AdditiveBlending,
        depthWrite: false,
        fog: false,
      }),
    );
    sprite.position.copy(p);
    sprite.scale.setScalar(size);
    scene.add(sprite);
    return sprite;
  }
  const flashes = Array.from({ length: 16 }, () => glow(new V(), 1));
  const beams = Array.from({ length: 16 }, (_, i) => {
    const a = (i * Math.PI) / 8,
      p = polar(a, 12, 10);
    const lamp = glow(p, 3);
    const shaft = new T.Mesh(
      new T.CylinderGeometry(0.13, 1.8, 1, 32, 1, true),
      new T.ShaderMaterial({
        uniforms: { tint: { value: new T.Color(i % 2 ? 0xff6688 : 0x749aff) } },
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        vertexShader: `varying float strength;
 void main(){
 vec4 eye=modelViewMatrix*vec4(position,1.);
 strength=pow(max(0.,dot(normalize(normalMatrix*normal),normalize(-eye.xyz))),2.)*smoothstep(0.,1.,uv.y);
 gl_Position=projectionMatrix*eye;
 }`,
        fragmentShader: `uniform vec3 tint; varying float strength;
 void main(){gl_FragColor=vec4(tint,.38*strength);}`,
      }),
    );
    scene.add(shaft);
    return { shaft, p, a, lamp };
  });
  let last = -1;
  function update(t: number, camera: T.Camera) {
    rig.visible = camera.position.y < 8.9;
    if (Math.floor(t * 24) !== last) {
      last = Math.floor(t * 24);
      audience.update(t, camera);
      flashes.forEach((flash, i) => {
        const phase = (t * 2 + i * 0.21) % 1;
        if (phase < 0.1 || flash.position.y === 0)
          flash.position
            .copy(fans[Math.floor(set.rand() * fans.length)].feet)
            .addScaledVector(Y, 1.45);
        flash.scale.setScalar(2.6 * Math.max(0, 1 - 3 * phase));
      });
    }
    for (const { shaft, p, a } of beams) {
      const end = polar(a + 0.68 * Math.sin(t * 0.68 + a * 3), 7.5, 0);
      shaft.position.lerpVectors(p, end, 0.5);
      shaft.scale.y = p.distanceTo(end);
      shaft.quaternion.setFromUnitVectors(Y, p.clone().sub(end).normalize());
    }
  }
  return { key, update, ropes, screens, board, dispose: audience.dispose };
}
