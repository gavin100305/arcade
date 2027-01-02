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

export function blocks({ scene, put, sign }: Kit) {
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
    put("box", 0x354052, center.clone().setY(h), w + 0.5, 1, depth + 0.5, q);
    put("box", 0x556179, center.clone().setY(h + 1), w * 0.6, 3, depth * 0.45, q);
  }
  for (let d = 0; d < length - 16; d += 24) {
    if (d<204 || d>length-94 || (d>=1650 && d<=2210) || (d>2370 && d<2680)) continue;
    const f = frame(d);
    for (const s of [-1, 1]) {
      const p = f.at(s * 29);
      if ((d > 1060 && d < 1350 && s < 0) || (d > 2170 && d < 2380 && s > 0) || (d + 24 * s) % 120 === 0) {
        for (let i = -1; i <= 1; i++) {
          const tree = f.at(s * 14.6).addScaledVector(f.forward, i * 7.6);
          put("box", 0x4e535b, tree.clone().add(new V(0, 0.4, 0)), 3, 0.7, 3, basis(f));
          put("pole", 0x543d32, tree.clone().add(new V(0, 2.4, 0)), 0.34, 4.6, 0.34);
          for (let j = 0; j < 7; j++)
            put(
              "rock",
              [0x43724c, 0x35624c, 0x6d8743][j % 3],
              tree.clone().add(new V(Math.sin(j * 2) * 1.32, 5 + rand() * 2.3, Math.cos(j * 2) * 1.46)),
              3.7,
              3.4,
              3.7,
            );
        }
        continue;
      }
      if (clearance(p.x, p.z) < 26) continue;
      const w = 19 + rand() * 4,
        h = 23 + Math.floor(rand() ** 2 * 24) * 4;
      const q = basis(f);
      tower(p, q, w, h, 20, Math.floor(rand() * 4));
      const shop = signs[Math.floor(rand() * signs.length)];
      sign(shop, f.at(s * 17.22, 5.74), 10, 1.9, q.clone().multiply(rotation((-s * Math.PI) / 2)));
      if (d % 72 === 0) {
        put("box", 0x242435, f.at(s * 16.55, 10.3), 3.6, 7.6, 0.42, q);
        const portrait = q.clone().multiply(new T.Quaternion().setFromAxisAngle(new V(0, 0, 1), Math.PI / 2));
        sign(shop, f.at(s * 16.55, 10.3).addScaledVector(f.forward, -0.24), 7, 1.45, portrait);
      }
      const trim = [0xbb3c30, 0x193945, 0x255475, 0x563145][Math.floor(rand() * 4)];
      put("box", trim, f.at(s * 18.25, 5.2), 1.9, 0.5, w, q);
      put("box", 0x252637, f.at(s * 18.8, 2.54), 0.6, 4.8, w, q);
      for (let j = -3; j <= 3; j++) {
        const window = f.at(s * 18.42, 2.49).addScaledVector(f.forward, j * 2.65);
        put("box", rand() > 0.38 ? 0xffdfab : 0x6097b2, window, 0.22, 3.64, 2.42, q);
        put("box", 0x384954, window.clone().addScaledVector(f.right, -s * 0.17), 0.24, 0.13, 2.42, q);
      }
    }
  }
  for (let x = -630; x <= 630; x += 48)
    for (let z = -530; z <= 530; z += 48) {
      if ((z < -225 && Math.abs(x+24)<240) || clearance(x, z) < 68 || rand() < 0.24) continue;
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
        vec2 floors = vec2(.6, length(instanceMatrix[1].xyz)/124.);
        vMapUv = uv*floors + fract(instanceMatrix[3].xz*.017);
        #ifdef USE_EMISSIVEMAP
          vEmissiveMapUv = vMapUv;
        #endif
      `,
      );
    };
    const geo = new T.BoxGeometry();
    const mesh = new T.InstancedMesh(geo, mat, batch.length);
    batch.forEach((m, i) => mesh.setMatrixAt(i, m));
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
  });
}
