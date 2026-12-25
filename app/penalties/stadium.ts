import * as T from "three";
import { kit, paint, rotation, V } from "../track/kit";
import { crowd, jerseys, type Fan } from "../track/crowd";
import type { Point } from "./kick";
const navy = 0x162143,
  aqua = 0x39ffce,
  gold = 0xffc335,
  white = 0xfffbee;
const pi = Math.PI;

function grass() {
  const map = paint(2048, 3072, (c) => {
    c.fillStyle = "#197548";
    c.fillRect(0, 0, 2048, 3072);
    for (let i = 0; i < 20; i++) {
      c.fillStyle = i % 2 ? "#218a56" : "#29955a";
      c.fillRect(0, 192 + i * 134.4, 2048, 135);
    }
    for (let i = 0; i < 220000; i++) {
      c.fillStyle = i % 2 ? "#092d2022" : "#dcffd929";
      c.fillRect(Math.random() * 2048, Math.random() * 3072, 1, 3);
    }
    c.translate(1024, 192);
    c.scale(25.6, 25.6);
    c.strokeStyle = "#f5fff5";
    c.lineWidth = 0.12;
    c.strokeRect(-34, 0, 68, 105);
    function arc(x: number, y: number, r: number, a = 0, b = 2 * pi) {
      c.beginPath();
      c.arc(x, y, r, a, b);
      c.stroke();
    }
    for (let i = 0; i < 2; i++) {
      c.save();
      if (i) {
        c.translate(0, 105);
        c.scale(1, -1);
      }
      c.strokeRect(-20.16, 0, 40.32, 16.5);
      c.strokeRect(-9.16, 0, 18.32, 5.5);
      arc(0, 11, 0.1);
      arc(0, 11, 9.15, 0.645, pi - 0.645);
      arc(-34, 0, 1, 0, pi / 2);
      arc(34, 0, 1, pi / 2, pi);
      c.restore();
    }
    c.beginPath();
    c.moveTo(-34, 52.5);
    c.lineTo(34, 52.5);
    c.stroke();
    arc(0, 52.5, 9.15);
    arc(0, 52.5, 0.1);
  });
  const field = new T.Mesh(new T.PlaneGeometry(80, 120), new T.MeshStandardMaterial({ map, roughness: 1 }));
  field.rotation.x = -pi / 2;
  field.position.z = 52.5;
  return field;
}

function net(scene: T.Scene) {
  const points: number[] = [];
  function line(a: number[], b: number[]) {
    points.push(...a, ...b);
  }
  for (let i = 0; i <= 54; i++) {
    const x = ((i - 27) * 3.72) / 27;
    line([x, 0, -1.75], [x, 2.5, -1.5]);
    line([x, 2.5, -1.5], [x, 2.5, 0]);
  }
  for (let i = 0; i <= 18; i++) {
    const y = (2.5 * i) / 18,
      z = -1.75 + (0.25 * i) / 18;
    line([-3.72, y, z], [3.72, y, z]);
    for (const x of [-3.72, 3.72]) line([x, y, z], [x, y, 0]);
  }
  for (let i = 1; i <= 11; i++) {
    const z = (-1.5 * i) / 11;
    line([-3.72, 2.5, z], [3.72, 2.5, z]);
    for (const x of [-3.72, 3.72]) line([x, 0, (z * 7) / 6], [x, 2.5, z]);
  }
  const g = new T.BufferGeometry(),
    p = new T.Float32BufferAttribute(points, 3);
  g.setAttribute("position", p);
  const mesh = new T.LineSegments(
    g,
    new T.LineBasicMaterial({ color: white, transparent: true, opacity: 0.55 }),
  );
  scene.add(mesh);
  let moving = false;
  return (at: Point | undefined, age: number) => {
    const active = !!at && age >= 0 && age < 1;
    if (!active && !moving) return;
    moving = active;
    for (let i = 0; i < points.length; i += 3) {
      let z = points[i + 2];
      if (active && z < -1.4) {
        const d = Math.hypot(at.x - points[i], at.y - points[i + 1]);
        z -= 0.65 * Math.exp(-d * d * 1.6 - age * 4) * Math.sin(age * 17);
      }
      p.setZ(i / 3, z);
    }
    p.needsUpdate = true;
  };
}
export function stadium(scene: T.Scene) {
  const set = kit(scene),
    { put, sign, beam, rand } = set;
  scene.fog = new T.FogExp2(0x7779a8, 0.0035);
  const sky = new T.Mesh(
    new T.SphereGeometry(740, 48, 28),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      vertexShader:
        "varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `varying vec3 v;void main(){vec3 d=normalize(v);float y=max(0.,d.y);
 vec3 c=mix(vec3(.84,.32,.21),vec3(.18,.12,.33),smoothstep(0.,.24,y));
 c=mix(c,vec3(.015,.024,.105),smoothstep(.16,.65,y));
 c+=vec3(1.,.55,.23)*pow(max(0.,dot(d,normalize(vec3(.75,.13,-.65)))),55.);
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 }`,
    }),
  );
  scene.add(sky, grass(), new T.HemisphereLight(0xe1f2ff, 0xadc5da, 1.78));
  const key = new T.DirectionalLight(0xffefda, 1.96);
  key.position.set(-20, 40, 19);
  const rim = new T.DirectionalLight(0xbadaff, 1.45);
  rim.position.set(18, 28, -16);
  scene.add(key, rim);
  put("box", 0x18233a, new V(0, -0.45, 52.5), 900, 0.4, 900);
  put("box", 0x125e40, new V(0, -0.13, 52.5), 96, 0.22, 138);
  const ripple = net(scene);
  for (const end of [0, 105]) {
    const s = end ? 1 : -1;
    for (const x of [-3.72, 3.72]) {
      beam(new V(x, 0, end), new V(x, 2.5, end), 0.12, white);
      beam(new V(x, 0, end), new V(x, 0, end + s * 1.75), 0.09, white);
      beam(new V(x, 2.5, end), new V(x, 2.5, end + s * 1.5), 0.06, white);
      beam(new V(x, 0, end + s * 1.75), new V(x, 2.5, end + s * 1.5), 0.05, white);
    }
    beam(new V(-3.78, 2.5, end), new V(3.78, 2.5, end), 0.12, white);
    for (const x of [-34, 34]) {
      put("pole", white, new V(x, 0.85, end), 0.055, 1.7, 0.055);
      put("box", gold, new V(x + 0.24, 1.52, end), 0.48, 0.34, 0.03);
    }
  }
  const word = (text: string, bg: string, fg: string, w = 1024) =>
    paint(w, 128, (c) => {
      c.fillStyle = bg;
      c.fillRect(0, 0, w, 128);
      c.fillStyle = fg;
      c.textAlign = "center";
      c.font = "italic 900 86px Arial";
      c.fillText(text, w / 2, 94, w * 0.9);
      for (let i = 0; i < w; i += 6) {
        c.fillStyle = "#12123322";
        c.fillRect(i, 0, 1, 128);
      }
    });
  const title = word("AURORA PARK", "#121931", "#60ffd6"),
    league = word("ARCADE   /   CUP", "#4d22ad", "#ffffff"),
    ad = word("⚡   ARCADE   ⚡", "#ffcb30", "#161735");
  for (let i = -3; i <= 3; i++)
    sign([title, league, ad][(i + 3) % 3], new V(i * 10, 0.64, -6.8), 9.92, 1.26, rotation(0));
  for (const s of [-1, 1])
    for (let i = 0; i < 11; i++)
      sign([ad, title, league][i % 3], new V(s * 37, 0.62, 2 + i * 10), 9.96, 1.2, rotation((-s * pi) / 2));
  const sections: Fan[][] = [],
    bulbs: T.Vector3[] = [],
    flags: T.Mesh[] = [];
  const count = 56,
    da = (2 * pi) / count;
  // The field runs toward -Z. Flatten the oval at the ends to wrap the corners.
  function ring(a: number, r: number, h: number) {
    return new V(Math.sin(a) * (51 + r), h, 52.5 - Math.cos(a) * (65 + r));
  }
  for (let i = 0; i < count; i++) {
    const a = i * da,
      p = ring(a, 0, 0),
      tan = ring(a + da / 2, 0, 0).sub(ring(a - da / 2, 0, 0)),
      yaw = Math.atan2(-tan.z, tan.x);
    const inward = rotation(yaw),
      width = tan.length();
    const fans: Fan[] = [];
    for (let row = 0; row < 14; row++) {
      const h = 1.2 + row * 0.83 + (row >= 7 ? 1.6 : 0),
        r = row * 1.4;
      put("box", row % 2 ? 0x263363 : 0x222853, ring(a, r, h / 2), width + r * da + 0.35, h, 1.65, inward);
      if (row === 7) sign(i % 3 ? league : title, ring(a, r - 1, h - 0.85), width + r * da, 1.28, inward);
      const seats = Math.floor((width + r * da) / 1.06);
      for (let j = 0; j < seats; j++) {
        if (rand() < 0.06 || (i % 4 === 2 && j === 0)) continue;
        const pos = ring(a + da * ((j + 0.5) / seats - 0.5), r, h);
        const color =
          rand() > 0.52 ? (i % 8 < 4 ? 0xffb524 : 0x16dcb2) : jerseys[Math.floor(rand() * jerseys.length)];
        if (p.z < 18 || row < 2)
          fans.push({
            feet: pos,
            facing: inward,
            phase: rand() * 6,
            scale: 0.63 + rand() * 0.1,
            color,
            both: rand() > 0.6,
            mascot: row === 0 && j === 2 && p.z < -6,
          });
        else {
          put("box", color, pos.clone().add(new V(0, 0.71, 0)), 0.65, 0.8, 0.5, inward);
          put("soft", white, pos.clone().add(new V(0, 1.38, 0)), 0.76, 0.55, 0.6, inward);
          put(
            "box",
            navy,
            pos.clone().add(new V(0, 1.38, 0.31).applyQuaternion(inward)),
            0.59,
            0.29,
            0.06,
            inward,
          );
        }
      }
    }
    sections.push(fans);
    const top = 17.2 + Math.cos(4 * a) * 1.6;
    const outer = ring(a, 21, top),
      inner = ring(a, -3, top + 1);
    put("box", i % 2 ? 0x33427d : 0x283162, ring(a, 21, top / 2), width + 2.75, top, 1.1, inward);
    for (const h of [3, 6, 9, 12, 15])
      put("box", h === 12 ? aqua : 0x7698bc, ring(a, 21.7, h), width + 2.6, 0.28, 0.12, inward);
    beam(ring(a, 22, 0), ring(a + da, 22, top), 0.48, i % 2 ? white : aqua);
    beam(ring(a, 22, 0), outer, 0.48, white);
    put("box", 0x283056, ring(a, 9, top + 0.5), width + 3, 0.38, 25, inward);
    beam(outer, inner, 0.45, white);
    beam(inner, ring(a + da, -3, 18.2 + Math.cos(4 * (a + da)) * 1.6), 0.32, aqua);
    beam(outer, ring(a, 18, top + 4), 0.22, white);
    beam(ring(a, 18, top + 4), inner, 0.14, white);
    if (i % 2 === 0) {
      const light = ring(a, -3, top - 0.3);
      put("box", navy, light, width * 0.9, 1.4, 0.56, inward);
      for (let j = -3; j <= 3; j++)
        for (const y of [0, 0.49]) {
          const spot = light.clone().add(new V(j * 0.65, y, 0.38).applyQuaternion(inward));
          put("box", 0xffffff, spot, 0.52, 0.38, 0.08, inward);
          if (j % 3 === 0) bulbs.push(spot);
        }
    }
    if (i % 3 === 0) {
      const pole = ring(a, 19, top + 6);
      beam(outer, pole, 0.12, white);
      const flag = new T.Mesh(
        new T.PlaneGeometry(4.4, 2.4, 14, 2).translate(2.2, 0, 0),
        new T.MeshBasicMaterial({ color: i % 2 ? aqua : gold, side: T.DoubleSide }),
      );
      flag.position.copy(pole);
      scene.add(flag);
      flags.push(flag);
    }
  }
  // Arrival plaza, entrance portals and lit skyline outside the stadium.
  for (let i = 0; i < 160; i++) {
    const a = rand() * pi * 2,
      r = 120 + rand() * 200,
      h = 8 + rand() * 58,
      w = 9 + rand() * 20;
    put("box", i % 2 ? 0x333652 : 0x202942, ring(a, r, h / 2), w, h, 17, rotation(-a));
    for (let j = 4; j < h; j += 4)
      put(
        "box",
        rand() > 0.45 ? 0xffbc70 : 0x648ac0,
        ring(a, r - 8.6, j),
        w * 0.78,
        0.42,
        0.22,
        rotation(-a),
      );
  }
  for (let i = -6; i <= 6; i++) {
    put("box", navy, new V(i * 3, 2, -35.2), 2.9, 4, 2);
    put("box", 0xffd29a, new V(i * 3, 1.9, -36.25), 2.38, 3.6, 0.1);
    put("box", 0x485579, new V(i * 3, 0.01, -51), 2.9, 0.1, 28);
  }
  // Tree-lined paths and ticket queues beneath the gate.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 8; i++) {
      const x = side * 21,
        z = -39 - i * 6;
      put("pole", navy, new V(x, 3, z), 0.2, 6, 0.2);
      put("soft", white, new V(x, 6, z), 1.4, 0.32, 1.4);
      bulbs.push(new V(x, 6.2, z));
      for (let j = 0; j < 4; j++) {
        const tx = x + side * (4 + j * 9),
          size = 4 + rand() * 2;
        put("pole", 0x432934, new V(tx, 1.6, z), 0.6, 3.6, 0.6);
        put("rock", i % 2 ? 0x166057 : 0x234757, new V(tx, 3.8, z), size, size, size);
      }
    }
    put("box", aqua, new V(side * 19.6, 0.07, -52), 0.18, 0.06, 30);
  }
  for (let i = 0; i < 160; i++) {
    const x = (rand() - 0.5) * 36,
      z = -38 - 26 * rand();
    put("box", jerseys[i % jerseys.length], new V(x, 0.69, z), 0.65, 1.22, 0.44);
    put("soft", white, new V(x, 1.52, z), 0.77, 0.61, 0.58);
    put("box", navy, new V(x, 1.55, z + 0.29), 0.62, 0.34, 0.06);
  }
  sign(title, new V(0, 8, -36), 34, 4.25, rotation(pi));
  const panel = paint(1024, 320, () => {});
  put("box", navy, new V(0, 12, -17), 19, 6.6, 0.5);
  sign(panel, new V(0, 12, -16.7), 18.5, 6, rotation(0));
  const ctx = panel.image.getContext("2d")!;
  let previous = "";
  function board(text: string) {
    if (previous === text) return;
    previous = text;
    ctx.fillStyle = "#101637";
    ctx.fillRect(0, 0, 1024, 320);
    ctx.fillStyle = "#36ffc7";
    ctx.textAlign = "center";
    ctx.font = "900 54px Arial";
    ctx.fillText("A U R O R A    P A R K", 512, 85);
    ctx.fillStyle = "#fff";
    ctx.font = "italic 900 156px Arial";
    ctx.fillText(text, 512, 251, 970);
    panel.needsUpdate = true;
  }
  const glow = paint(64, 64, (c) => {
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, "#fff");
    g.addColorStop(0.16, "#d8faffaa");
    g.addColorStop(1, "#aadfff00");
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 64);
  });
  scene.add(
    new T.Points(
      new T.BufferGeometry().setFromPoints(bulbs),
      new T.PointsMaterial({
        map: glow,
        size: 4,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    ),
  );
  const fans = crowd(scene, sections);
  set.finish(34);
  let last = -1;
  return {
    ripple,
    board,
    dispose: fans.dispose,
    update(t: number, camera: T.Camera, cheer: number) {
      sky.position.copy(camera.position);
      if (Math.floor(t * 20) === last) return;
      last = Math.floor(t * 20);
      fans.update(t, camera, cheer);
      flags.forEach((flag, i) => {
        const p = flag.geometry.attributes.position;
        for (let j = 0; j < p.count; j++) {
          const x = p.getX(j);
          p.setZ(j, x * 0.18 * Math.sin(x * 1.8 - t * 6 + i));
        }
        p.needsUpdate = true;
      });
    },
  };
}
