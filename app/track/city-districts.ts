import * as T from "three";
import { frame, weather } from "./circuit";
import { basis, paint, rotation, V, type Kit } from "./kit";
import { halos } from "./city-light";

// Poster artwork is drawn at sign resolution so lettering stays sharp
// at street level and mipmaps naturally soften distant panels.
function poster(index: number) {
  const [base, accent, title, caption] = [
    ["#330c50", "#ff4371", "NOVA", "MIDNIGHT RADIO"],
    ["#042845", "#21eee1", "WAVE", "SURF CLUB"],
    ["#5a151f", "#ffab38", "SOL", "SUNSET CINEMA"],
    ["#201345", "#af79ff", "ORBIT", "CITY OBSERVATORY"],
  ][index];
  return paint(512, 768, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 768);
    g.addColorStop(0, base);
    g.addColorStop(0.5, accent);
    g.addColorStop(1, base);
    c.fillStyle = g;
    c.fillRect(0, 0, 512, 768);
    c.fillStyle = "#fff6c7";
    c.beginPath();
    c.arc(256, 319, 181, 0, 2 * Math.PI);
    c.fill();
    c.fillStyle = base;
    for (let i = 0; i < 13; i++) {
      const y = 290 + i * 20;
      c.beginPath();
      c.moveTo(0, y);
      for (let j = 0; j <= 512; j += 4) c.lineTo(j, y + Math.sin(j * 0.015 + index + i * 0.16) * index * 12);
      c.lineTo(512, y + 3 + i);
      c.lineTo(0, y + 3 + i);
      c.fill();
    }
    c.fillRect(0, 521, 512, 247);
    c.fillStyle = "#fff";
    c.textAlign = "center";
    c.font = "italic 1000 138px sans-serif";
    c.fillText(title, 256, 655, 450);
    c.font = "bold 30px sans-serif";
    c.fillStyle = accent;
    c.fillText(caption, 256, 715);
    c.strokeStyle = accent;
    c.lineWidth = 9;
    c.strokeRect(8, 8, 496, 752);
    for (let i = 0; i < 6; i++) c.fillRect(45 + i * 26, 48, 14, 35);
  });
}

function theatre({ put, sign, scene, beam }: Kit) {
  const lobbies = [0, 1, 2, 3].map((style) =>
    paint(768, 384, (c) => {
      const glass = c.createLinearGradient(0, 0, 0, 384);
      glass.addColorStop(0, "#372941");
      glass.addColorStop(0.25, ["#ef9a5a", "#628390", "#a59170", "#577578"][style]);
      glass.addColorStop(0.72, ["#773234", "#152833", "#543a2d", "#152628"][style]);
      glass.addColorStop(1, "#211828");
      c.fillStyle = glass;
      c.fillRect(0, 0, 768, 384);
      for (let i = 0; i < 6; i++) {
        const x = i * 128;
        c.fillStyle = "#fff2b3";
        c.fillRect(x + 34, 54, 60, 6);
        if (style === 2 || style === 3) {
          for (let y = 125; y <= 230; y += 28) {
            c.fillStyle = "#1e1716";
            c.fillRect(x + 8, y, 115, 6);
            for (let k = 0; k < 10; k++) {
              const h = 9 + 12 * Math.abs(Math.sin(i + y + k * 1.5));
              c.fillStyle = ["#60382c", "#a08155", "#342b27", "#795341"][(k + i) % 4];
              c.fillRect(x + 11 + k * 11, y - h, 8, h);
            }
          }
        } else if (style === 1) {
          c.fillStyle = "#19313b";
          for (let y = 108; y < 212 + i * 13; y += 6) c.fillRect(x, y, 128, 4);
        } else if (i % 3 !== 0) {
          c.fillStyle = "#342023";
          c.beginPath();
          c.arc(x + 68, 207, 12, 0, Math.PI * 2);
          c.fill();
          c.fillRect(x + 49, 222, 38, 46);
        }
        c.fillStyle = "#241f23";
        c.fillRect(x + 4, 246, 120, 64);
        c.fillStyle = "#140f20";
        c.fillRect(x, 0, 9, 384);
        c.fillStyle = "#fbd499";
        c.fillRect(x + 9, 0, 2, 384);
        c.fillRect(x + 100, 164, 4, 61);
        c.fillStyle = "#d9eeff24";
        c.beginPath();
        c.moveTo(x + 8, 0);
        c.lineTo(x + 107, 0);
        c.lineTo(x + 10, 288);
        c.fill();
      }
      c.fillStyle = "#171122";
      c.fillRect(0, 101, 768, 8);
      c.fillRect(0, 345, 768, 39);
      c.fillStyle = "#161819";
      c.fillRect(0, 0, 768, 80);
      c.textAlign = "center";
      c.font = "600 37px sans-serif";
      c.fillStyle = "#ffedc5";
      c.fillText(
        ["M E R I D I A N   •   T I C K E T S", "H O T E L    N ° 9", "R E C O R D S", "E S P R E S S O"][
          style
        ],
        384,
        56,
      );
    }),
  );
  const stone = [0xb9ab96, 0x836456, 0xafa69a, 0x594c4c];
  const maps = [0, 1, 2, 3].map(poster);
  const gold: T.Vector3[] = [];
  const bulbs: T.Vector3[] = [];
  for (let i = 0; i < 10; i++) {
    const d = -72 + i * 28;
    const f = frame(d);
    for (const s of [-1, 1]) {
      const q = basis(f);
      const style = (i + (s === 1 ? 1 : 0)) % 4;
      const floors = 4 + ((i * 7 + s * 3 + 6) % 6);
      const h = 7 + floors * 3.75;
      const colour = stone[style];
      const at = (x: number, y: number, z: number) => f.at(s * x, y).addScaledVector(f.forward, z);
      const block = (x: number, y: number, z: number, w: number, height: number, l: number, c: number) =>
        put("box", c, at(x, y, z), w, height, l, q);
      block(27, h / 2, 0, 18, h, 27.8, colour);
      block(27, h + 2, 0, 13, 4, 23, 0x5d5a59);
      block(27, h + 5, 3, 8, 2.6, 8, 0x3b4148);
      for (const y of [6.7, h - 1, h]) block(17.7, y, 0, 1.35, 0.35, 27.95, colour);
      for (let z = -12; z <= 12; z += 4) {
        block(17.68, h / 2 + 3, z + 1.8, 0.64, h - 6, 0.52, colour);
        for (let floor = 0; floor < floors; floor++) {
          const y = 8.5 + floor * 3.75;
          const glass = weather === "night" && Math.sin(floor * 82 + z + i * 5) > 0.42 ? 0xffcc89 : 0x23323f;
          block(17.95, y, z, 0.25, 2.63, 2.94, glass);
          block(17.77, y, z, 0.14, 2.64, 0.12, colour);
          block(17.77, y + 0.52, z, 0.14, 0.11, 2.94, colour);
          block(17.6, y - 1.33, z, 0.86, 0.2, 3.17, colour);
          if (style === 2 && floor % 2 === 0) {
            block(17.15, y - 1.35, z, 1.55, 0.18, 3.42, 0x302e31);
            block(16.41, y - 0.56, z, 0.09, 0.09, 3.42, 0x302e31);
            for (const dx of [-1.64, 0, 1.64]) block(16.41, y - 1, z + dx, 0.09, 0.91, 0.09, 0x302e31);
          }
        }
      }
      const marquee = (i + (s > 0 ? 1 : 0)) % 3 === 0;
      if (marquee) {
        const centre = f.at(s * 16.3, 14);
        const face = q.clone().multiply(rotation(-s * 1.35));
        put("box", 0x251c32, centre, 8.6, 12.8, 0.54, face);
        sign(
          maps[(i + (s > 0 ? 2 : 0)) % 4],
          centre.clone().add(new V(0, 0, 0.3).applyQuaternion(face)),
          8,
          12,
          face,
        );
      }
      block(15.6, 6.3, 0, 5.7, 0.8, 26, marquee ? 0x6c2530 : 0x262a2e);
      block(12.73, 6.66, 0, 0.16, 0.09, 26, 0xcca16d);
      for (let j = -12; j <= 12; j += 2) {
        const at = (x: number, y: number) => f.at(s * x, y).addScaledVector(f.forward, j);
        if (marquee) bulbs.push(at(12.69, 6.3));
        if (j % 6 === 0 && j < 12) {
          put("pole", 0xb38b61, at(15.5, 3), 0.45, 6, 0.45);
          put("box", 0x151628, at(17.12, 3).addScaledVector(f.forward, 3), 0.7, 5.8, 5.85, q);
          sign(
            lobbies[marquee ? 0 : style],
            at(16.71, 3).addScaledVector(f.forward, 3),
            5.76,
            5.28,
            q.clone().multiply(rotation((-s * Math.PI) / 2)),
          );
        }
      }
    }
    if (i % 3 !== 1) continue;
    let last = f.at(-13, 12.8);
    for (let j = -12; j <= 13; j++) {
      const p = f.at(j, 9.1 + 0.022 * j * j);
      beam(last, p, 0.045, 0x382437);
      gold.push(p);
      last = p;
    }
  }
  for (const points of [bulbs, gold]) {
    const mesh = new T.InstancedMesh(
      new T.SphereGeometry(points === gold ? 0.13 : 0.18, 8, 6),
      new T.MeshBasicMaterial({ color: 0xffdc88 }),
      points.length,
    );
    points.forEach((p, i) => mesh.setMatrixAt(i, new T.Matrix4().makeTranslation(p)));
    scene.add(mesh);
    if (weather !== "day") halos(scene, points, 0xff8c31, 1.9);
  }
}

function viaduct({ put, beam, scene }: Kit) {
  // The harbour extends beyond the bridge, between the two headlands.
  const sea = new T.Mesh(
    new T.PlaneGeometry(430, 460),
    new T.MeshStandardMaterial({ color: 0x185476, roughness: 0.37, metalness: 0.36 }),
  );
  const clock = { value: 0 };
  sea.material.onBeforeCompile = (shader) => {
    shader.uniforms.seaTime = clock;
    shader.fragmentShader =
      "uniform float seaTime;\n" +
      shader.fragmentShader.replace(
        "#include <normal_fragment_maps>",
        `
      #include <normal_fragment_maps>
      vec2 p=(inverseTransformDirection(normalize(vViewPosition),viewMatrix)*length(vViewPosition)-cameraPosition).xz;
      p+=vec2(sin(p.y*.7+seaTime*.43),cos(p.x*.38+seaTime*.37));
      float swell=sin(dot(p,vec2(.34,.68))+seaTime);
      float ripple=sin(p.x*1.8+p.y*.3+seaTime*1.7+2.*swell)+sin(p.y*3.2+p.x*.4+seaTime*.83);
      vec3 slope=vec3(ripple,0.,swell+sin(p.y*4.+seaTime+2.*ripple));
      normal=normalize(normal+.053*mat3(viewMatrix)*slope);
    `,
      );
  };
  sea.rotation.x = -Math.PI / 2;
  sea.position.set(-24, 0.21, -459);
  scene.add(sea);
  const lights: T.Vector3[] = [];
  for (const s of [-1, 1]) {
    for (const d of [1800, 2070]) {
      const f = frame(d);
      const top = f.at(s * 11.7, 58);
      beam(f.at(s * 14, -16), top, 2.7, 0xb23c35);
      beam(top, f.at(s * 3, 35), 1.3, 0xff7941);
      for (let i = -8; i <= 8; i++) {
        const end = frame(d + i * 14).at(s * 11.6, 1.4);
        beam(f.at(s * 11.7, 58 - Math.abs(i) * 2.7), end, 0.143, 0xffdbba);
        lights.push(end);
      }
      lights.push(top);
    }
    for (let d = 1680; d < 2200; d += 4) {
      const f = frame(d);
      put("box", 0x435375, f.at(s * 10.6, 0.91), 0.34, 1.4, 4.1, basis(f));
      put("box", 0xffbf37, f.at(s * 10.6, 1.63), 0.46, 0.1, 4.1, basis(f));
    }
  }
  for (const d of [1800, 2070]) {
    const f = frame(d);
    for (const h of [20, 35, 55]) beam(f.at(-12, h), f.at(12, h), 2.4, 0xc84532);
  }
  if (weather !== "day") halos(scene, lights, 0xff8731, 6);
  return (time: number) => {
    clock.value = time;
  };
}

function subway({ put, scene, sign }: Kit) {
  const bars: T.Matrix4[] = [];
  const arrow = paint(256, 128, (c) => {
    c.fillStyle = "#152037";
    c.fillRect(0, 0, 256, 128);
    c.strokeStyle = "#ffbf59";
    c.lineWidth = 20;
    for (let x = 20; x < 230; x += 79) {
      c.beginPath();
      c.moveTo(x, 12);
      c.lineTo(x + 52, 64);
      c.lineTo(x, 116);
      c.stroke();
    }
  });
  for (let d = 2390; d < 2660; d += 4) {
    const f = frame(d),
      q = basis(f);
    put("box", 0x232838, f.at(0, 9.5), 27, 1.25, 6, q);
    for (const s of [-1, 1]) {
      put("box", 0x434859, f.at(s * 11.3, 4.6), 1.2, 9.3, 6, q);
      if (d % 12 === 2) {
        put("box", 0x253147, f.at(s * 10.71, 4.5), 0.4, 9, 0.65, q);
        const bend = f.right.dot(frame(d + 15).forward);
        if (bend * s < -0.19) {
          const facing = q.clone().multiply(rotation(-s * 1.12));
          if (s > 0) facing.multiply(new T.Quaternion().setFromAxisAngle(new V(0, 0, 1), Math.PI));
          sign(arrow, f.at(s * 10.03, 3.6), 3.4, 1.7, facing);
        }
      }
      for (const y of [1.7, 7.6]) {
        bars.push(new T.Matrix4().compose(f.at(s * 10.62, y), q, new V(0.22, 0.16, 5.6)));
      }
    }
    if (d % 12 === 2) bars.push(new T.Matrix4().compose(f.at(0, 8.74), q, new V(15, 0.22, 0.46)));
  }
  const strips = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshBasicMaterial(), bars.length);
  bars.forEach((m, i) => {
    strips.setMatrixAt(i, m);
    strips.setColorAt(i, new T.Color(m.elements[13] - frame(2390).point.y < 3 ? 0xff6049 : 0x80f6ff));
  });
  scene.add(strips);
}

export function districts(world: Kit) {
  theatre(world);
  subway(world);
  return viaduct(world);
}
