import { upperBowl, runway } from "./venue";
import * as T from "three";
import { crowd, jerseys, type Fan } from "../track/crowd";
import { kit, paint, rotation, V, Y } from "../track/kit";
import { banner, blue, box, ink, label, lit, red, ring, sign } from "./ring";

export function arena(scene: T.Scene, ringside = false) {
  const set = kit(scene),
    fans: Fan[] = [];
  scene.background = new T.Color(0x08091a);
  scene.fog = new T.FogExp2(0x090922, 0.031);
  const ropes = ring(scene);
  box(scene, 94, 0.2, 94, 0, -1.25, 0, 0x14172b);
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
      for (let i = 0; i < 20; i++) {
        fans.push({
          feet: new V(side * 3.64, -1.15, end * (8.3 + i * 1.1)),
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
      if (Math.abs(Math.sin(a)) * r < 4 + r * 0.13) continue;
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
  // Banked side seating continues past the lower bowl up to the entrance portals.
  for (const side of [-1, 1])
    for (const end of [-1, 1])
      for (let row = 0; row < 7; row++) {
        const x = side * (4.92 + row * 1.04),
          h = -0.58 + row * 0.69;
        const start = Math.max(8, Math.sqrt(21 ** 2 - x * x));
        set.put(
          "box",
          0x1c203e,
          new V(x, (h - 1.15) / 2, (end * (start + 29)) / 2),
          1.07,
          h + 1.15,
          29 - start,
        );
        for (let z = start + 0.6; z < 29; z += 1.15)
          fans.push({
            feet: new V(x, h, end * z),
            facing: rotation((-side * Math.PI) / 2),
            phase: set.rand() * 7,
            scale: 0.72,
            both: true,
            color: jerseys[Math.floor(set.rand() * jerseys.length)],
            mascot: false,
          });
      }
  if (!ringside) upperBowl(set);
  const lanes = [runway(set, -1, board), runway(set, 1, board)];
  // Commentary desks on the two sides clear of the walkways.
  for (const s of [-1, 1]) {
    const desk = new T.Group();
    desk.position.x = s * 0.57;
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
        feet: new V(s * 7.09, -1.14, -s * x),
        facing: rotation((-s * Math.PI) / 2),
        phase: 0,
        scale: 0.68,
        both: false,
        color: 0x394670,
        mascot: false,
      });
    }
  }
  // The fixed ringside camera cannot see the roof, the upper tiers or the near stand.
  // Batch distant spectators and only articulate spectators visible near the ring.
  const animated = ringside
    ? fans.filter((f) => {
        if (f.feet.z > 3) return false;
        if (f.feet.length() < 11) return true;
        const size = f.scale,
          head = f.feet.clone().addScaledVector(Y, 1.7 * size);
        set.put(
          "box",
          f.color,
          head,
          1.12 * size,
          0.85 * size,
          0.88 * size,
          f.facing,
        );
        set.put(
          "box",
          ink,
          head.clone().add(new V(0, 0, 0.41 * size).applyQuaternion(f.facing)),
          size,
          0.55 * size,
          0.21 * size,
          f.facing,
        );
        set.put(
          "box",
          0x565872,
          f.feet.clone().addScaledVector(Y, 0.68 * size),
          size,
          1.25 * size,
          0.52 * size,
          f.facing,
        );
        return false;
      })
    : fans;
  set.finish();
  const audience = crowd(scene, [animated]);
  const key = new T.SpotLight(0xfff5e2, 530, 24, 0.83, 0.7, 1.65);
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
  function update(t: number, camera: T.Camera, intensity = 0) {
    lanes.forEach((lane) => lane.update(t));
    rig.visible = camera.position.y < 8.9;
    if (Math.floor(t * 24) !== last) {
      last = Math.floor(t * 24);
      audience.update(t, camera, intensity);
      flashes.forEach((flash, i) => {
        const phase = (t * 2 + i * 0.21) % 1;
        if (phase < 0.1 || flash.position.y === 0)
          flash.position
            .copy(fans[Math.floor(set.rand() * fans.length)].feet)
            .addScaledVector(Y, 1.45);
        flash.scale.setScalar(
          (1.95 + 1.25 * intensity) *
            Math.max(0, 1 - (4 - intensity * 1.6) * phase),
        );
      });
    }
    for (const { shaft, p, a } of beams) {
      const end = polar(a + 0.68 * Math.sin(t * 0.68 + a * 3), 7.5, 0);
      shaft.position.lerpVectors(p, end, 0.5);
      shaft.scale.y = p.distanceTo(end);
      shaft.quaternion.setFromUnitVectors(Y, p.clone().sub(end).normalize());
    }
  }
  return {
    key,
    lanes,
    update,
    ropes,
    screens,
    board,
    dispose: audience.dispose,
  };
}
