import * as T from "three";
import { weather } from "./circuit";
import { paint, V, type Kit } from "./kit";

// A transparent spray of leaves, with the veins following the twigs.
// Several intersecting sprays form each bough, not a camera-facing sprite.
export function avenueTrees({ scene, beam, put }: Kit) {
  let seed = 918;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const map = paint(512, 512, (c) => {
    function twig(x: number, y: number, a: number, len: number, level: number) {
      const u = x + Math.sin(a) * len,
        v = y - Math.cos(a) * len;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(u, v);
      c.lineWidth = 1 + level * 0.9;
      c.strokeStyle = "#645442";
      c.stroke();
      if (level > 0) {
        for (let i = -1; i <= 1; i++)
          twig(u, v, a + i * (0.42 + rand() * 0.42), len * (0.58 + rand() * 0.18), level - 1);
      }
      if (level <= 2)
        for (let j = 0; j < 16; j++) {
          const f = rand(),
            r = 5 + rand() * 10;
          c.save();
          c.translate(x + (u - x) * f + (rand() - 0.5) * 50, y + (v - y) * f + (rand() - 0.5) * 48);
          c.rotate(a + rand() * 3);
          c.fillStyle = ["#637642", "#95ab58", "#b6bc65", "#495b36", "#7b954d"][Math.floor(rand() * 5)];
          c.beginPath();
          c.ellipse(0, 0, r * 0.47, r, 0, 0, Math.PI * 2);
          c.fill();
          c.restore();
        }
    }
    for (const a of [-0.59, 0.54, 0]) twig(256, 510, a, 133, 4);
  });
  const clock = { value: 0 };
  const material = new T.MeshStandardMaterial({ map, side: T.DoubleSide, alphaTest: 0.38, roughness: 0.96 });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.windClock = clock;
    shader.vertexShader =
      "uniform float windClock;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `
      #include <begin_vertex>
      vec3 base=instanceMatrix[3].xyz;
      float phase=windClock+base.x*.24+base.z*.19;
      float sway=sin(phase)+.32*sin(phase*2.6+base.y);
      transformed.x+=uv.y*uv.y*.046*sway;
      transformed.z+=.034*sin(phase*3.+uv.x*5.)*uv.y;
    `,
      );
  };
  const roots: T.Vector3[] = [];
  const groups = new Map<string, { m: T.Matrix4; color: T.Color }[]>();
  function plant(p: T.Vector3, scale: number) {
    roots.push(p);
    put("pole", 0x333337, p.clone().add(new V(0, 0.017, 0)), 1.48, 0.042, 1.48);
    put("pole", 0x49372b, p.clone().add(new V(0, 0.044, 0)), 1.16, 0.024, 1.16);
    const key = Math.floor(p.x / 100) + ":" + Math.floor(p.z / 100);
    const cluster = groups.get(key) ?? [];
    groups.set(key, cluster);
    const at = (x: number, y: number, z: number) => new V(x, y, z).multiplyScalar(scale).add(p);
    const fork = at(rand() * 0.18, 2.58, 0);
    put("cone", 0x473932, at(0.08, 1.35, 0), 0.48 * scale, 2.8 * scale, 0.48 * scale);
    const gold = rand() < 0.16;
    for (let i = 0; i < 11; i++) {
      const a = i * 2.4 + rand() * 0.6,
        radius = 1.9 - i * 0.13;
      const branch = at(Math.sin(a) * radius, 3.4 + i * 0.37 + rand() * 0.6, Math.cos(a) * radius);
      const elbow = fork.clone().lerp(branch, 0.48);
      elbow.x += scale * (rand() - 0.5) * 0.62;
      elbow.z += scale * (rand() - 0.5) * 0.62;
      beam(fork, elbow, (0.09 + rand() * 0.09) * scale, 0x503d31);
      beam(elbow, branch, 0.092 * scale, 0x594434);
      for (let k = 0; k < 3; k++) {
        const yaw = a + k * 1.85;
        const tip = branch
          .clone()
          .add(new V(Math.sin(yaw), 0.7 + rand(), Math.cos(yaw)).multiplyScalar(0.78 * scale));
        beam(branch, tip, 0.056 * scale, 0x544330);
        const q = new T.Quaternion().setFromEuler(
          new T.Euler(0.2 + rand() * 0.95, yaw, (rand() - 0.5) * 1.45, "YXZ"),
        );
        const m = new T.Matrix4().compose(
          tip,
          q,
          new V(2.35 + rand(), 2.38 + rand(), 2).multiplyScalar(scale),
        );
        const color = new T.Color(gold ? 0xffb04a : 0xc8ebbc).multiplyScalar(
          (0.49 + i * 0.055 + rand() * 0.34) * (weather === "night" ? 1.75 : 1),
        );
        cluster.push({ m, color });
      }
    }
  }
  function finish() {
    const shade = paint(128, 128, (c) => {
      const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
      g.addColorStop(0, "#10121599");
      g.addColorStop(0.5, "#10121550");
      g.addColorStop(1, "#10121500");
      c.fillStyle = g;
      c.fillRect(0, 0, 128, 128);
    });
    const shadows = new T.InstancedMesh(
      new T.PlaneGeometry(4.6, 4.6).rotateX(-Math.PI / 2),
      new T.MeshBasicMaterial({ map: shade, transparent: true, depthWrite: false }),
      roots.length,
    );
    roots.forEach((p, i) => shadows.setMatrixAt(i, new T.Matrix4().makeTranslation(p.x, p.y + 0.018, p.z)));
    scene.add(shadows);
    const geo = new T.PlaneGeometry(1, 1, 2, 3);
    for (const group of groups.values()) {
      const crowns = new T.InstancedMesh(geo, material, group.length);
      group.forEach(({ m, color }, i) => {
        crowns.setMatrixAt(i, m);
        crowns.setColorAt(i, color);
      });
      crowns.castShadow = crowns.receiveShadow = true;
      scene.add(crowns);
    }
  }
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  return {
    plant,
    finish,
    update(time: number) {
      clock.value = reduced.matches ? 0 : time * (weather === "rain" ? 2.9 : 1.55);
    },
  };
}
