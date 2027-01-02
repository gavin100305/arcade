import * as T from "three";
import { V, rotation, red, yellow, white, ink, blue, type Kit } from "./kit";
import { clearance, weather } from "./circuit";

// Tint the thin, backlit edges of palm fronds without a second lighting pass.
export function palmMaterial() {
  const leaf = new T.MeshStandardMaterial({ roughness: .83 });
  leaf.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `#if NUM_DIR_LIGHTS > 0
        float backlight = max(0., -dot(normal, directionalLights[0].direction));
        float edge = 1. - max(0., dot(normal, normalize(vViewPosition)));
        outgoingLight += diffuseColor.rgb * vec3(.85,.5,.08) * backlight * (.3 + edge);
      #endif
      #include <opaque_fragment>`,
    );
  };
  return leaf;
}

export function keys({ scene, put, beam, rand }: Kit) {
  const ocean = new T.PlaneGeometry(6600, 6600, 1, 1);
  ocean.rotateX(-Math.PI / 2);
  const clear = weather === "day";
  const water = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.47 });
  const clock = { value: 0 };
  const light = { value: new V() };
  const warmth = { value: 0 };
  water.onBeforeCompile = (s) => {
    s.uniforms.clock = clock;
    s.uniforms.coastSun = light;
    s.uniforms.warmth = warmth;
    s.vertexShader =
      "varying vec3 world;\n" +
      s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nworld=position;");
    s.fragmentShader =
      "varying vec3 world; uniform float clock, warmth; uniform vec3 coastSun;\n" +
      s.fragmentShader.replace(
        "#include <color_fragment>",
        `
    vec2 uv=world.xz;
    float a=sin(uv.x*.009+sin(uv.y*.021))*sin(uv.y*.017+sin(uv.x*.023))+.22*cos(uv.x*.042+sin(uv.y*.08));
    float wave=sin(uv.x*.68+uv.y*2.1+clock+sin(uv.x*.31+clock))+sin(uv.y*1.3+clock*.43+cos(uv.x*.42-uv.y*.47));
    vec3 sea=mix(vec3(.006,.29,.56),vec3(.015,.83,.69),smoothstep(-1.1,.95,a));
    float detail=1.-smoothstep(.3,1.6,length(fwidth(uv)));
    sea+=detail*(.018*sin(uv.y*.55+sin(uv.x*.13+clock)+sin(uv.y*.28))+.016*cos(uv.x*.26+sin(uv.y*.07)));
    sea=mix(sea,vec3(.055,.28,.64),smoothstep(300.,680.,length(uv)));
    // Reflect the painted sky and break the sun trail into small flecks.
    vec3 eye=normalize(cameraPosition-world);
    vec3 ripple=normalize(vec3(.055*sin(uv.x*.74+clock),1.,.056*wave)*vec3(detail,1.,detail));
    vec3 reflected=reflect(-eye,ripple);
    float fresnel=pow(1.-clamp(eye.y,0.,1.),3.);
    vec3 horizon=mix(vec3(.42,.86,1.),vec3(1.,.51,.24),warmth);
    sea=mix(sea,horizon,.46*fresnel);
    float sunDot=max(0.,dot(reflected,coastSun));
    float glint=pow(sunDot,90.)*(.38+.62*detail);
    sea+=vec3(1.,.76,.39)*(glint*1.4+smoothstep(.995,.999,sunDot));
    diffuseColor.rgb=mix(sea,vec3(.8,1.,1.),smoothstep(1.79,1.98,wave)*.59*detail);
  `,
      );
  };
  const sea = new T.Mesh(ocean, water);
  sea.receiveShadow = true;
  scene.add(sea);
  const green = [0x209a55, 0x47bd53, 0x93d638, 0x1aa475];
  const colors = [red, yellow, blue, 0xff7550, 0x1cbaa7];
  function palm(x: number, y: number, z: number, size: number) {
    const lean = (rand() - 0.5) * size * 0.5;
    const start = new V(x, y, z),
      top = new V(x + lean, y + size, z);
    const mid = start.clone().lerp(top, 0.56);
    mid.x -= size * 0.06;
    beam(start, mid, size * 0.115, 0x945438);
    beam(mid, top, size * 0.086, 0xbe7944);
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4,
        dir = new V(Math.cos(a), 0, Math.sin(a));
      const up = i % 2 ? 0.16 : 0.02;
      const end = top.clone().addScaledVector(dir, size * 0.25);
      end.y += up * size;
      const tail = end.clone().addScaledVector(dir, size * 0.3);
      tail.y -= size * 0.2;
      for (const [p, q] of [
        [top, end],
        [end, tail],
      ]) {
        const delta = q.clone().sub(p);
        const spin = new T.Quaternion().setFromUnitVectors(new V(1, 0, 0), delta.normalize());
        put("leaf", green[i % 4], p.clone().lerp(q, 0.5), size * 0.54, size * 0.125, size * 0.26, spin);
      }
    }
    for (let j = 0; j < 3; j++)
      put(
        "ball",
        0x80462c,
        top.clone().add(new V(Math.cos(j * 2) * 0.5, -0.35, Math.sin(j * 2) * 0.5)),
        0.9,
        0.96,
        0.9,
      );
  }
  const shores: [number, number, number][] = [];
  function island(x: number, z: number, r: number, h: number) {
    shores.push([x, z, r]);
    put("ball", 0x52ecd0, new V(x, -1, z), r * 2.5, 2.6, r * 2.5);
    put("ball", 0xffda87, new V(x, -2, z), r * 2.2, 9, r * 2.2);
    if (h > 4) {
      put("cone", 0xd28a54, new V(x, h * 0.5, z), r * 1.64, h, r * 1.64);
      put("pole", 0xf3b060, new V(x, h - 2, z), r * 1.05, 4, r * 1.05);
      put("ball", 0x78c945, new V(x, h, z), r * 1.16, 4, r * 1.16);
    }
    for (let i = 0; i < r * 0.45; i++) {
      const a = rand() * Math.PI * 2,
        d = r * (0.61 + rand() * 0.26);
      const px = x + Math.cos(a) * d,
        pz = z + Math.sin(a) * d;
      if (i % 4 === 0 && clearance(px, pz) > 21) palm(px, 1, pz, 7 + rand() * 7);
      else
        put(
          "rock",
          i % 3 ? green[i % 4] : 0xb46c44,
          new V(px, 1.5, pz),
          6 + rand() * 7,
          4 + rand() * 6,
          7,
          rotation(a),
        );
    }
  }
  function lighthouse(x: number, z: number, r: number) {
    island(x, z, r, 9);
    for (let i = 0; i < 6; i++) {
      const d = 13 - i * 0.85;
      put("pole", i % 2 ? red : white, new V(x, 13 + i * 5, z), d, 5.05, d);
    }
    for (const y of [11, 41, 46]) put("pole", ink, new V(x, y, z), 14, 1.3, 14);
    put("pole", yellow, new V(x, 43, z), 8, 5, 8);
    for (let i = 0; i < 8; i++)
      beam(
        new V(x + 4 * Math.cos(i * 0.785), 41, z + 4 * Math.sin(i * 0.785)),
        new V(x + 4 * Math.cos(i * 0.785), 46, z + 4 * Math.sin(i * 0.785)),
        0.45,
        ink,
      );
    put("tip", red, new V(x, 49, z), 15, 7, 15);
    put("ball", yellow, new V(x, 53, z), 2, 2, 2);
  }
  lighthouse(-39, 57, 34);
  lighthouse(271, 190, 34);
  lighthouse(-345, -112, 38);
  for (const [x, z, r, h] of [
    [-140, 13, 60, 35],
    [224, 70, 47, 19],
    [45, -95, 29, 9],
    [170, -173, 21, 8],
    [-220, -86, 31, 13],
    [-57, 164, 20, 6],
    [-160, 165, 32, 7],
    [-335, 55, 14, 4],
    [360, -40, 51, 19],
    [76, 184, 46, 14],
    [-228, 43, 42, 10],
  ]) {
    island(x, z, r, h);
    for (let i = 0; i < 6; i++) {
      const a = i * 2.4,
        px = x + Math.cos(a) * r * 0.32,
        pz = z + Math.sin(a) * r * 0.32;
      if (clearance(px, pz) < 23) continue;
      if (i % 2) palm(px, h + 1, pz, 9 + rand() * 10);
      else {
        const height = 5 + rand() * 9;
        put("box", white, new V(px, h + height / 2, pz), 10, height, 9);
        put("cone", colors[i % colors.length], new V(px, h + height + 1.5, pz), 15, 4, 13);
        for (let j = 0; j < 3; j++) put("box", blue, new V(px + j * 3 - 3, h + height - 2, pz), 1.65, 2, 9.2);
      }
    }
  }
  // Leave the north and east horizons open for the view from the high road.
  for (let i = 0; i < 52; i++) {
    const a = i * 2.4,
      r = 516 + rand() * 290,
      x = Math.cos(a) * r,
      z = Math.sin(a) * r * 0.87;
    if ((x > 80 && z < 270) || (z < -290 && x > -375) || (x < 0 && z > 0 && x > -290)) continue;
    const h = 28 + rand() ** 2 * 135,
      w = 60 + rand() * 116;
    put("rock", 0xf0b571, new V(x, -8, z), w * 1.6, 46, w * 1.54, rotation(a));
    for (let k = -1; k < 2; k++) {
      const xx = x + w * k * 0.32,
        zz = z + w * Math.sin(a * k) * 0.31;
      const width = w * (0.53 + rand() * 0.37),
        height = h * (1 - Math.abs(k) * 0.36);
      put(
        "cone",
        k === 0 ? 0xbf7150 : 0xd98a58,
        new V(xx, height * 0.46, zz),
        width,
        height,
        width * 0.92,
        rotation(a),
      );
      for (let j = 0; j < 4; j++) {
        const shift = 0.15 + j * 0.205;
        put(
          "pole",
          j % 2 ? 0xe6a267 : 0xb56650,
          new V(xx, height * shift, zz),
          width * (1.04 - shift * 0.45),
          height * 0.06,
          width * (0.96 - shift * 0.42),
          rotation(a),
        );
      }
      put("ball", 0x58aa49, new V(xx, height * 0.95, zz), width * 0.71, 16, width * 0.66);
      for (let j = 0; j < 8; j++) {
        const angle = j * 2.4,
          size = 8 + rand() * 17;
        put(
          "rock",
          green[j % 4],
          new V(xx + Math.sin(angle) * width * 0.22, height * 0.98 + 4, zz + Math.cos(angle) * width * 0.23),
          size,
          size * 0.86,
          size,
        );
      }
    }
  }
  // Waterfront hotels across the bay, with awnings and wraparound balcony lines.
  for (let i = 0; i < 22; i++) {
    const x = 351 + rand() * 85,
      z = -335 + i * 14,
      h = 19 + rand() ** 2 * 69,
      w = 15 + rand() * 13;
    put("box", 0xf3ca88, new V(x, 0, z), 86, 8, 28);
    put("soft", white, new V(x, h / 2, z), w, h, 19);
    for (let y = 7; y < h - 4; y += 5) {
      put("box", i % 3 ? 0x3c90b6 : 0x28a7ac, new V(x, y, z), w + 0.2, 3, 19.1);
      put("box", white, new V(x, y - 1.7, z), w + 2, 0.7, 21);
    }
    put("soft", colors[i % 5], new V(x, h, z), w + 1, 3, 20);
    palm(x - 27, 3, z, 10 + rand() * 5);
  }
  for (let i = 0; i < 50; i++) {
    const a = i * 2.4,
      r = 580 + rand() * 430,
      x = Math.cos(a) * r,
      z = Math.sin(a) * r,
      y = 125 + rand() * 205;
    for (let j = -2; j <= 2; j++) {
      const center = new V(x + j * 33, y + rand() * 12, z);
      const height = 30 + (3 - Math.abs(j)) * rand() * 26;
      if (clear) put("ball", 0xffffff, center, 82, height, 65);
    }
  }
  for (let i = 0; i < 65; i++) {
    const x = rand() * 920 - 470,
      z = rand() * 670 - 335;
    if (clearance(x, z) < 29 || Math.hypot(x + 140, z - 13) < 76 || (x > 300 && z < 0)) continue;
    put("soft", white, new V(x, 1, z), 5, 2, 12);
    put("box", ink, new V(x, 1, z), 5.1, 0.54, 11);
    beam(new V(x, 1, z), new V(x, 16, z), 0.24, ink);
    put("tip", colors[i % 5], new V(x, 9, z + 2), 0.45, 13, 7);
    put("tip", white, new V(x, 7, z - 2), 0.45, 9, 6);
  }
  for (const [i, [x, y, z]] of [
    [44, 94, 305],
    [121, 125, 45],
    [-230, 122, 18],
    [291, 115, -86],
    [-109, 134, -262],
    [402, 89, 178],
  ].entries()) {
    for (let j = 0; j < 12; j++) {
      const a = (j * Math.PI) / 6;
      put("ball", j % 2 ? white : colors[i % 5], new V(x + Math.cos(a) * 7, y, z + Math.sin(a) * 7), 10, 26, 10);
    }
    put("cone", ink, new V(x, y - 11, z), 9, 5, 9);
    put("soft", 0x995731, new V(x, y - 18, z), 5, 4, 5);
    for (const s of [-1, 1]) beam(new V(x + s * 2, y - 18, z), new V(x + s * 3, y - 11, z), 0.32, ink);
  }
  for (let x = -190; x <= -33; x += 14)
    for (const s of [-1, 1]) {
      const z = 110 + s * 23;
      put("box", 0xffd982, new V(x, 1, z), 14.1, 7, 23);
      put("box", 0x8dcc42, new V(x, 4.6, z), 14.1, 0.65, 22.8);
      if (s < 0 || x < -150) palm(x, 4.6, z, 10 + rand() * 6);
    }
  // One batch for all the shallow-water bands. Keep their centres open
  // so the shader only touches pixels near the shoreline.
  const ring = new T.RingGeometry(.97, 1.42, 64);
  ring.rotateX(-Math.PI / 2);
  const surf = new T.InstancedMesh(ring, new T.ShaderMaterial({
    uniforms: { clock, surfLight: { value: clear ? 1 : weather === "night" ? .14 : .43 } },
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec2 local;
      void main() {
        local = position.xz;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      varying vec2 local;
      uniform float surfLight;
      uniform float clock;
      void main() {
        float r = length(local);
        float phase = local.x * 27. + sin(local.y * 17. + clock);
        float edge = r + .018 * sin(phase) + .01 * cos(local.y * 46. - clock);
        float reef = 1. - smoothstep(1.05, 1.4, edge);
        float crest = abs(fract(edge * 9. + clock * .32) - .5);
        float foam = (1. - smoothstep(.055, .16, crest)) * smoothstep(-.5, .4, sin(phase * .6 + clock));
        gl_FragColor = vec4(mix(vec3(.04,.84,.71), vec3(.94,1.,1.),foam),reef*(.62+.34*foam)*surfLight);
        #include <colorspace_fragment>
      }`,
  }), shores.length);
  shores.forEach(([x,z,r], i) => surf.setMatrixAt(i, new T.Matrix4().makeScale(r,1,r).setPosition(x,.08,z)));
  scene.add(surf);
  return (time: number) => {
    clock.value = time;
    warmth.value = T.MathUtils.smoothstep(time, 24, 145);
    if (clear) light.value.set(.94, .29 - .192 * warmth.value, -.32).normalize();
    else {
      light.value.set(0, 0, 0);
      warmth.value = 0;
    }
  };
}
