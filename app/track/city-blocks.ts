import { avenueTrees } from "./city-trees";
import * as T from "three";
import { clearance, frame, length, weather } from "./circuit";
import { basis, rotation, paint, V, type Kit } from "./kit";

// Each floor has independently occupied offices, mullions, recessed blinds
// and a cool strip of reflected sky along the top edge of the glazing.
function facade(style: number, rand: () => number) {
  const night = weather === "night";
  return paint(512, 1024, (c) => {
    c.fillStyle = night ? "#111827" : ["#83909c", "#494d5a", "#b4a89b", "#657786"][style];
    c.fillRect(0, 0, 512, 1024);
    for (let y = 0; y < 1024; y += 32) {
      const open = rand() < 0.55;
      for (let x = 0; x < 512; x += 32) {
        const occupied = rand() < (open ? 0.49 : 0.08);
        const w = style === 2 ? 23 : 30;
        const tone = rand();
        const glass = c.createLinearGradient(0, y, 0, y + 28);
        glass.addColorStop(0, night ? "#273653" : "#aaccdb");
        glass.addColorStop(1, night ? "#090e1d" : "#324050");
        c.fillStyle = glass;
        c.fillRect(x + 1, y + 2, w, 25);
        c.fillStyle = night ? "#03091a" : "#24303a";
        c.globalAlpha = tone * 0.66;
        c.fillRect(x + 1, y + 2, w, 25);
        c.globalAlpha = 1;
        if (occupied && night) {
          c.fillStyle = tone < 0.32 ? "#93d9ff" : tone < 0.68 ? "#ffd59d" : "#fff2d8";
          c.globalAlpha = 0.34 + 0.65 * rand();
          c.fillRect(x + 2, y + 3, w - 2, 22);
          c.fillStyle = "#111a33";
          c.fillRect(x + 2, y + 17, w - 2, 9);
          c.fillRect(x + 5, y + 12, 7, 8);
          c.globalAlpha = 1;
        }
        c.fillStyle = "#0c162b88";
        c.fillRect(x + 14, y + 2, 2, 25);
        c.fillRect(x + 1, y + 2, w, 3 + tone * 8);
        c.fillStyle = "#efffff42";
        c.fillRect(x + 1, y + 27, w, 1);
      }
    }
  });
}

export function blocks(world: Kit) {
  const { scene, put, sign } = world;
  const trees = avenueTrees(world);
  for (let d = -73; d < 193; d += 14) {
    for (const side of [-1, 1]) {
      if (Math.abs(d) < 8 || Math.abs(d - 126) < 6) continue;
      trees.plant(frame(d).at(side * 11.96, 0.21), 0.87 + 0.12 * Math.sin(d * side));
    }
  }
  const names = [
    "SORA   /   HOTEL",
    "LOOP   24",
    "KINO",
    "METRO   M",
    "NORTH   BANK",
    "ARCADE",
    "NOVA   FM",
    "CAFE   86",
  ];
  const signs = names.map((name, i) =>
    paint(512, 96, (c) => {
      c.fillStyle = ["#133345", "#b01d40", "#263452", "#007268"][i % 4];
      c.fillRect(0, 0, 512, 96);
      c.fillStyle = ["#93feff", "#ffeba3", "#ffc4df", "#fff"][i % 4];
      c.shadowColor = c.fillStyle;
      c.shadowBlur = 10;
      c.font = "bold 54px sans-serif";
      c.textAlign = "center";
      c.fillText(name, 256, 68);
      c.fillRect(8, 4, 496, 3);
    }),
  );
  let seed = 4221;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const batches: T.Matrix4[][] = [[], [], [], []];
  function tower(p: T.Vector3, q: T.Quaternion, w: number, h: number, depth: number, style: number) {
    const center = p.clone();
    center.y = h / 2;
    batches[style].push(new T.Matrix4().compose(center, q, new V(w, h, depth)));
    if (style === 3) {
      // A tapered crown on the round curtain-wall towers.
      put("pole", 0x556277, center.clone().setY(h), w * 1.015, 1.25, depth * 1.015, q);
      put("cone", 0x43526b, center.clone().setY(h + 3), w * 0.76, 6, depth * 0.76, q);
      put("pole", 0x394159, center.clone().setY(h + 11), 0.55, 14, 0.55, q);
      return;
    }
    put("box", 0x354052, center.clone().setY(h), w + 0.5, 1, depth + 0.5, q);
    const inset = style === 2 ? 0.76 : 0.55;
    put("box", 0x475362, center.clone().setY(h + 1), w * inset, 3, depth * 0.48, q);
    if (style === 1) {
      const crown = Math.floor(h * 0.16);
      batches[style].push(
        new T.Matrix4().compose(
          center.clone().setY(h + crown * 0.5),
          q,
          new V(w * 0.72, crown, depth * 0.74),
        ),
      );
      put("box", 0x505862, center.clone().setY(h + crown), w * 0.73, 1, depth * 0.75, q);
      put("pole", 0x3e434a, center.clone().setY(h + crown + 5), 0.34, 13, 0.34);
    }
    if (depth === 20) {
      const trim = [0x8e9396, 0x33404b, 0xb4aa98, 0x405364][style];
      for (const side of [-1, 1]) {
        for (let k = -2; k <= 2; k++) {
          const pos = new V(side * (w / 2 + 0.18), 0, (depth * k) / 5).applyQuaternion(q).add(center);
          put("box", trim, pos, 0.52, h, 0.32, q);
        }
      }
      for (let y = 7; y < h; y += style === 2 ? 4 : 13)
        put("box", trim, center.clone().setY(y), w + 0.68, 0.36, depth + 0.68, q);
    }
  }
  for (let d = 0; d < length - 16; d += 24) {
    if (d < 204 || d > length - 94 || (d >= 1650 && d <= 2210) || (d > 2370 && d < 2680)) continue;
    const f = frame(d);
    for (const s of [-1, 1]) {
      const p = f.at(s * 29);
      if ((d > 1060 && d < 1350 && s < 0) || (d > 2170 && d < 2380 && s > 0) || (d + 24 * s) % 120 === 0) {
        for (let i = -1; i <= 1; i++) {
          const tree = f.at(s * 14.6).addScaledVector(f.forward, i * 7.6);
          trees.plant(tree, 0.86 + rand() * 0.48);
        }
        continue;
      }
      if (clearance(p.x, p.z) < 26) continue;
      const w = 18 + rand() * 2,
        h = 23 + Math.floor(rand() ** 2 * 24) * 4;
      const q = basis(f);
      tower(p, q, w, h, 20, Math.floor(rand() * 4));
      if (d % 48 === 0) trees.plant(f.at(s * 13.8, 0.21), 0.78 + rand() * 0.28);
      const shop = signs[Math.floor(rand() * signs.length)];
      sign(shop, f.at(s * 17.22, 5.74), 10, 1.9, q.clone().multiply(rotation((-s * Math.PI) / 2)));
      if (d % 168 === 0) {
        put("box", 0x242435, f.at(s * 16.55, 10.3), 3.6, 7.6, 0.42, q);
        const portrait = q.clone().multiply(new T.Quaternion().setFromAxisAngle(new V(0, 0, 1), Math.PI / 2));
        sign(shop, f.at(s * 16.55, 10.3).addScaledVector(f.forward, -0.24), 7, 1.45, portrait);
      }
      const trim = [0xbb3c30, 0x193945, 0x255475, 0x563145][Math.floor(rand() * 4)];
      put("box", trim, f.at(s * 18.25, 5.2), 1.9, 0.5, w, q);
      put("box", 0x252637, f.at(s * 18.8, 2.54), 0.6, 4.8, w, q);
      for (let j = -3; j <= 3; j++) {
        const window = f.at(s * 18.42, 2.49).addScaledVector(f.forward, j * 2.65);
        put("box", rand() > 0.38 ? 0x455768 : 0x25313f, window, 0.22, 3.64, 2.42, q);
        const inside = window.clone().addScaledVector(f.right, -s * 0.13);
        put("box", 0x161e26, inside, 0.08, 3.75, 0.065, q);
        put("box", 0x19222a, inside.clone().add(new V(0, -1.42, 0)), 0.12, 0.68, 2.48, q);
        put("box", 0xb5af95, inside.clone().add(new V(0, 1.62, 0)), 0.12, 0.08, 1.8, q);
        put("box", 0x384954, window.clone().addScaledVector(f.right, -s * 0.17), 0.24, 0.13, 2.42, q);
      }
    }
  }
  for (let x = -630; x <= 630; x += 48)
    for (let z = -530; z <= 530; z += 48) {
      if ((z < -225 && Math.abs(x + 24) < 240) || clearance(x, z) < 68 || rand() < 0.24) continue;
      tower(
        new V(x, 0, z),
        new T.Quaternion(),
        28 + rand() * 14,
        40 + rand() ** 2 * 170,
        34,
        Math.floor(rand() * 4),
      );
    }
  batches.forEach((batch, style) => {
    const map = facade(style, rand);
    const mat = new T.MeshStandardMaterial({ map, roughness: 0.37, metalness: 0.18 });
    if (weather === "night") {
      mat.emissiveMap = map;
      mat.emissive.setHex(0xffffff);
      mat.emissiveIntensity = 0.88;
    }
    map.wrapS = map.wrapT = T.RepeatWrapping;
    mat.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader.replace(
        "#include <uv_vertex>",
        `
        #include <uv_vertex>
        vec2 floors = vec2(max(.375,round(length(instanceMatrix[0].xyz)/2.3)/16.),round(length(instanceMatrix[1].xyz)/3.85)/32.);
        vMapUv = uv*floors + floor(fract(instanceMatrix[3].xz*.017)*16.)/16.;
        #ifdef USE_EMISSIVEMAP
          vEmissiveMapUv = vMapUv;
        #endif
      `,
      );
      // Fresnel sky reflections and a second plane behind the glazing.
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
        vec2 pane=fract(vMapUv*vec2(16.,32.));
        vec2 border=min(pane,1.-pane);
        float glass=smoothstep(.035,.094,border.x)*smoothstep(.06,.16,border.y);
        vec3 ray=normalize(vViewPosition);
        vec3 reflected=inverseTransformDirection(reflect(-ray,normal),viewMatrix);
        vec3 inside=inverseTransformDirection(ray,viewMatrix);
        vec2 shift=vec2(dot(inside,normalize(vec3(reflected.z,0.,-reflected.x)+vec3(.001))),inside.y);
        vec2 back=pane+shift*.41;
        float recess=smoothstep(.44,.5,max(abs(back.x-.5),abs(back.y-.5)));
        float sky=smoothstep(-.12,.65,reflected.y);
        float fresnel=pow(1.-clamp(dot(ray,normal),0.,1.),3.);
        float distanceFade=1.-smoothstep(65.,175.,length(vViewPosition));
        outgoingLight*=1.-recess*glass*.42*distanceFade;
        #ifdef USE_EMISSIVEMAP
          outgoingLight+=vec3(.024,.048,.095)*glass*(sky+.6*fresnel);
        #else
          outgoingLight+=vec3(.23,.34,.46)*glass*(sky+.42*fresnel);
        #endif
        #include <opaque_fragment>`,
      );
    };
    const geo = style === 3 ? new T.CylinderGeometry(0.5, 0.5, 1, 32) : new T.BoxGeometry();
    if (style === 3) {
      const uv = geo.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * Math.PI);
    }
    const mesh = new T.InstancedMesh(geo, mat, batch.length);
    batch.forEach((m, i) => mesh.setMatrixAt(i, m));
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
  });
  trees.finish();
  return trees.update;
}
