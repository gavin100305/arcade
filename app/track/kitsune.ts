import * as T from "three";
import { clearance, frame, length, halfWidthAt, weather } from "./circuit";
import { basis, V, type Kit } from "./kit";

export function kitsune({ scene, put, rand, beam }: Kit) {
  const vermilion = 0xff472d,
    slate = 0x252447,
    gold = 0xffc253;
  put("box", 0x173657, new V(0, -8, 0), 3600, 12, 3600);
  // Outer ridge, snow line, then wooded islands rising out of the valley.
  for (let i = 0; i < 52; i++) {
    const a = i * 2.4,
      r = 665 + rand() * 410,
      h = 110 + rand() * 260;
    const x = Math.cos(a) * r,
      z = Math.sin(a) * r;
    put("tip", i % 2 ? 0x434079 : 0x29325a, new V(x, h / 2 - 10, z), 420, h, 410);
    if (h > 290) put("tip", 0xffe3ec, new V(x, h * 0.91 - 9, z), 78, h * 0.18, 76);
  }
  for (let i = 0; i < 360; i++) {
    const x = rand() * 1060 - 530,
      z = rand() * 870 - 435;
    const radius = Math.min(87, clearance(x, z) - 17);
    if (radius < 10) continue;
    const h = radius * (0.55 + rand() * 0.9);
    put("rock", i % 2 ? 0x25475b : 0x233854, new V(x, -6, z), radius * 2, h * 2, radius * 2);
    for (let j = 0; j < 6; j++) {
      const p = new V(x + (rand() - 0.5) * radius, h * 0.71, z + (rand() - 0.5) * radius);
      put("tip", j % 2 ? 0x12726e : 0x144959, p, 7, 15 + rand() * 18, 7);
    }
  }
  for (let d = 100; d < length - 100; d += 10) {
    const f = frame(d);
    for (const side of [-1, 1]) {
      const p = f.at(side * (23 + rand() * 16));
      const space = clearance(p.x,p.z);
      if (space < 20) continue;
      const h = 6 + rand() * 7;
      const width = Math.min(44,2*(space-13));
      put("cone", 0x32415c, p.clone().setY(p.y*.5-2), width, p.y+3, width);
      put("rock", 0x225458, p.clone().setY(p.y-2), width*.68, 6, width*.68);
      beam(p.clone().add(new V(0, -6, 0)), p.clone().add(new V(0, h, 0)), 0.9, 0x542948);
      if (Math.sin(d * 0.023) > 0.33) {
        for (let k = 0; k < 5; k++)
          put(
            "rock",
            k % 2 ? 0xff86b5 : 0xffbed8,
            p.clone().add(new V(Math.cos(k * 2) * 3, h + rand() * 3, Math.sin(k * 2) * 3)),
            8,
            7,
            8,
          );
      } else
        for (let k = 0; k < 3; k++)
          put(
            "tip",
            k % 2 ? 0x198080 : 0x105666,
            p.clone().add(new V(0, h - 2 + k * 4, 0)),
            10 - k * 2,
            11,
            10 - k * 2,
          );
    }
  }
  for (const [x, z] of [
    [-50, 173],
    [149, -36],
    [-268, -114],
    [264, 128],
    [-114, -158],
  ]) {
    if (clearance(x, z) < 23) continue;
    put("rock", slate, new V(x, 0, z), 46, 98, 46);
    for (let i = 0; i < 5; i++) {
      const w = 26 - i * 3,
        y = 44 + i * 8;
      put("box", vermilion, new V(x, y, z), w * 0.73, 8, w * 0.73);
      put("box", gold, new V(x, y + 1, z), w * 0.75, 3, w * 0.75);
      put("box", slate, new V(x, y + 4, z), w, 1.2, w);
      put("cone", 0x214862, new V(x, y + 6, z), w * 1.18, 4, w * 1.18);
      for (const a of [-1, 1])
        for (const b of [-1, 1]) put("tip", gold, new V(x + a * w * 0.46, y + 5, z + b * w * 0.46), 2, 4, 2);
    }
    put("tip", gold, new V(x, 92, z), 3, 18, 3);
  }
  const lanterns: T.Matrix4[] = [];
  for (let d = 0; d < length - 15; d += 16) {
    const f = frame(d),
      q = basis(f);
    const edge = halfWidthAt(d) + 2.3;
    const gate = d % 320 === 96 || (d >= 144 && d <= 256 && d % 32 === 0);
    for (const s of [-1, 1]) {
      put(
        "pole",
        gate ? vermilion : slate,
        f.at(s * edge, gate ? 5.8 : 1.8),
        gate ? 1 : 0.26,
        gate ? 13 : 5,
        gate ? 1 : 0.26,
        q,
      );
      put("box", slate, f.at(s * edge, 4.4), 1.2, 0.26, 1.2, q);
      put("box", slate, f.at(s * edge, 2.61), .48, .15, .48, q);
      lanterns.push(new T.Matrix4().compose(f.at(s * edge, 3.45), q, new V(1, 1.7, 1)));
    }
    if (gate) {
      put("box", vermilion, f.at(0, 9.4), edge * 2 + 3.4, 0.7, 1, q);
      put("box", vermilion, f.at(0, 11.6), edge * 2 + 6.4, 1.2, 1.6, q);
      put("box", slate, f.at(0, 12.5), edge * 2 + 7.4, 0.65, 2.1, q);
      put("box", gold, f.at(0, 10.5), 2.1, 2.4, 1.2, q);
    }
  }
  const paper = new T.MeshBasicMaterial();
  paper.onBeforeCompile = shader => {
    shader.vertexShader = "varying vec3 shell, localEye;\n" + shader.vertexShader.replace(
      "#include <begin_vertex>", "#include <begin_vertex>\n shell = position; localEye = normalize((vec4(cameraPosition - instanceMatrix[3].xyz,0.) * instanceMatrix).xyz);",
    );
    shader.fragmentShader = "varying vec3 shell, localEye;\n" + shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `float heat = smoothstep(.0,.95,max(0.,dot(normalize(shell),localEye)));
       float rib = cos(shell.y*71.);
       outgoingLight = mix(vec3(.66,.065,.012),vec3(1.,.77,.34),heat*(1.-smoothstep(.18,.52,abs(shell.y))));
       outgoingLight *= 1.-.32*smoothstep(.68,1.,rib)*(1.-smoothstep(.015,.06,fwidth(shell.y)));
       #include <opaque_fragment>`,
    );
  };
  const lamps = new T.InstancedMesh(
    new T.SphereGeometry(0.5, 10, 7),
    paper,
    lanterns.length,
  );
  lanterns.forEach((m, i) => lamps.setMatrixAt(i, m));
  scene.add(lamps);
  if (weather === "night") {
    const glow = new T.InstancedMesh(new T.PlaneGeometry(), new T.ShaderMaterial({
      transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      vertexShader: `varying vec2 offset;
        void main(){
          vec4 p = modelViewMatrix * instanceMatrix[3];
          offset = position.xy;
          p.xy += offset*5.;
          gl_Position = projectionMatrix * p;
        }`,
      fragmentShader: `varying vec2 offset;
        void main(){
          gl_FragColor = vec4(1.,.42,.12,.42*exp(-dot(offset,offset)*23.));
        }`,
    }), lanterns.length);
    lanterns.forEach((m, i) => glow.setMatrixAt(i, m));
    scene.add(glow);
  }
  const petals = new T.BufferGeometry();
  petals.setAttribute(
    "position",
    new T.Float32BufferAttribute(
      Array.from({ length: 1350 }, () => rand() * 70 - 35),
      3,
    ),
  );
  const bloom = new T.Points(
    petals,
    new T.PointsMaterial({ color: 0xffbdd8, size: 0.19, transparent: true, opacity: 0.82, depthWrite: false }),
  );
  scene.add(bloom);
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  bloom.visible = !still && weather !== "rain";
  return (time: number, camera: T.Camera) => {
    // Wrap around the viewer in world space to avoid particles sticking to the camera.
    const pos = petals.getAttribute("position");
    const eye = camera.position;
    const wrap = (v: number) => v - 70 * Math.round(v / 70);
    for (let i = 0; i < pos.count && bloom.visible; i++) {
      pos.setXYZ(
        i,
        eye.x + wrap(i * 17.31 + time * 1.4 + Math.sin(time + i) - eye.x),
        eye.y + wrap(i * 37.14 - time * 2 - eye.y),
        eye.z + wrap(i * 9.327 + time * 0.7 - eye.z),
      );
    }
    pos.needsUpdate = true;
    bloom.frustumCulled = false;
  };
}
