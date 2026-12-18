import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { frame, length } from "./circuit";
import { basis, paint } from "./kit";
import { colors, powers, type Pickup, type Power } from "./pickups";

// Bake the coloured parts into a single draw call per collectible.
function sculpt(kind: Power) {
  const pieces: T.BufferGeometry[] = [];
  function add(geo: T.BufferGeometry, color: string, z: number, angle = 0) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    g.rotateZ(angle).translate(0, 0, z);
    const tint = new T.Color(color);
    const rgb = new T.BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3);
    for (let i = 0; i < rgb.count; i++) rgb.setXYZ(i, tint.r, tint.g, tint.b);
    g.setAttribute("color", rgb);
    pieces.push(g);
  }
  function relief(shape: T.Shape, size: number, tint: string, z: number, depth: number) {
    const geo = new T.ExtrudeGeometry(shape, {
      depth,
      bevelSegments: 3,
      bevelSize: 0.048,
      bevelThickness: 0.055,
      curveSegments: 10,
    });
    add(geo.scale(size, size, 1), tint, z);
  }
  const dark = "#15213a",
    ice = "#f8fcff";
  if (kind === "Boost") {
    const bolt = new T.Shape();
    bolt.moveTo(0.05, 1.1);
    bolt.lineTo(-0.78, -0.07);
    bolt.lineTo(-0.14, -0.07);
    bolt.lineTo(-0.42, -1.1);
    bolt.lineTo(0.8, 0.31);
    bolt.lineTo(0.12, 0.31);
    bolt.lineTo(0.59, 1.1);
    bolt.closePath();
    relief(bolt, 1.04, "#c64a0c", -0.23, 0.32);
    relief(bolt, 0.94, colors.Boost, 0.09, 0.09);
    relief(bolt, 0.69, "#fff4a0", 0.18, 0.025);
  } else if (kind === "Shield") {
    const crest = new T.Shape();
    crest.moveTo(0, 1.07);
    crest.lineTo(0.94, 0.73);
    crest.bezierCurveTo(0.94, -0.33, 0.71, -0.73, 0, -1.12);
    crest.bezierCurveTo(-0.71, -0.73, -0.94, -0.33, -0.94, 0.73);
    crest.closePath();
    relief(crest, 1, dark, -0.22, 0.32);
    relief(crest, 0.93, ice, 0.11, 0.07);
    relief(crest, 0.8, "#1676dc", 0.19, 0.07);
    const half = new T.Shape();
    half.moveTo(0, 0.77);
    half.lineTo(-0.67, 0.51);
    half.quadraticCurveTo(-0.64, -0.37, 0, -0.78);
    half.closePath();
    relief(half, 0.95, colors.Shield, 0.27, 0.015);
    const star = new T.Shape();
    for (let i = 0; i < 8; i++) {
      const r = i % 2 ? 0.16 : 0.43,
        a = (i * Math.PI) / 4;
      star[i ? "lineTo" : "moveTo"](Math.sin(a) * r, 0.1 + Math.cos(a) * r);
    }
    star.closePath();
    relief(star, 0.9, ice, 0.31, 0.02);
  } else {
    add(new T.TorusGeometry(0.78, 0.315, 12, 40), "#242938", 0);
    add(new T.TorusGeometry(0.76, 0.066, 8, 40), colors.Grip, 0.31);
    add(new T.TorusGeometry(0.54, 0.075, 8, 40), ice, 0.255);
    add(new T.CircleGeometry(0.54, 32), dark, 0.19);
    for (let i = 0; i < 5; i++)
      add(new T.BoxGeometry(0.13, 0.51, 0.09).translate(0, 0.26, 0), colors.Grip, 0.3, (i * Math.PI * 2) / 5);
    add(new T.CircleGeometry(0.17, 12), ice, 0.36);
    for (let i = 0; i < 20; i++)
      add(new T.BoxGeometry(0.21, 0.09, 0.4).translate(0, 1.06, 0), "#384055", 0, (i * Math.PI) / 10);
  }
  // The emblem sits above a recessed, enamelled hexagonal casing.
  for (const g of pieces) g.scale(0.82, 0.82, 0.82).translate(0, 0, 0.18);
  const shell = new T.Shape();
  const points = Array.from(
    { length: 6 },
    (_, i) => new T.Vector2(Math.sin((i * Math.PI) / 3), Math.cos((i * Math.PI) / 3)),
  );
  for (let i = 0; i < 6; i++) {
    const tip = points[i],
      a = tip.clone().lerp(points[(i + 5) % 6], 0.16),
      b = tip.clone().lerp(points[(i + 1) % 6], 0.16);
    shell[i ? "lineTo" : "moveTo"](a.x, a.y);
    shell.quadraticCurveTo(tip.x, tip.y, b.x, b.y);
  }
  shell.closePath();
  relief(shell, 1.52, "#17223c", -0.49, 0.26);
  relief(shell, 1.47, colors[kind], -0.23, 0.09);
  relief(shell, 1.36, "#effaff", -0.14, 0.03);
  relief(shell, 1.3, "#10213d", -0.11, 0.06);
  for (let i = 0; i < 6; i++) {
    const angle = ((i + 0.5) * Math.PI) / 3;
    add(new T.BoxGeometry(0.43, 0.074, 0.08).translate(0, 1.22, 0), ice, 0.015, angle);
  }
  const geometry = mergeGeometries(pieces);
  for (const piece of pieces) piece.dispose();
  return geometry;
}

export function pickupView(scene: T.Scene, items: Pickup[]) {
  const shapes = new Map(powers.map((k) => [k, sculpt(k)]));
  // Keep the face readable under bridges. A narrow reflection rolls over the bevels.
  const enamel = new T.ShaderMaterial({
    vertexColors: true,
    uniforms: { clock: { value: 0 } },
    vertexShader: `
     varying vec3 tint, n, local;
     void main(){
      tint=color; n=normalMatrix*normal;local=position;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
     }`,
    fragmentShader: `
     varying vec3 tint,n,local;
     uniform float clock;
     void main(){
      vec3 N=normalize(n);
      float key=max(dot(N,normalize(vec3(-.4,.65,.7))),0.);
      float spec=pow(max(dot(N,normalize(vec3(-.26,.43,1.))),0.),18.);
      float streak=1.-smoothstep(0.,.24,abs(local.x+.55*local.y+2.5-mod(clock*2.5,7.)));
      vec3 surface=tint*(.72+key*.68)+vec3(.17*spec+streak*.24);
      gl_FragColor=vec4(surface,1.);
      #include <colorspace_fragment>
     }`,
  });
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const map = paint(128, 128, (c) => {
    const shade = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    shade.addColorStop(0, "#fff");
    shade.addColorStop(0.42, "#ffffff99");
    shade.addColorStop(1, "#ffffff00");
    c.fillStyle = shade;
    c.fillRect(0, 0, 128, 128);
    c.strokeStyle = "white";
    c.lineWidth = 3;
    for (let i = 0; i < 6; i++) {
      c.beginPath();
      c.arc(64, 64, 46, (i * Math.PI) / 3 + 0.09, ((i + 1) * Math.PI) / 3 - 0.09);
      c.stroke();
    }
    c.lineWidth = 4;
    for (const y of [100, 111]) {
      c.beginPath();
      c.moveTo(49, y);
      c.lineTo(64, y - 6);
      c.lineTo(79, y);
      c.stroke();
    }
  });
  const shades = new Map(
    powers.map((k) => [
      k,
      new T.MeshBasicMaterial({ color: colors[k], map, transparent: true, opacity: 0.94, depthWrite: false }),
    ]),
  );
  const plane = new T.PlaneGeometry(3.9, 4.6);
  const markers = items.map((item) => {
    const model = new T.Mesh(shapes.get(item.kind)!, enamel);
    const pool = new T.Mesh(plane, shades.get(item.kind)!);
    const f = frame(item.d),
      orientation = basis(f);
    pool.quaternion.copy(orientation);
    pool.rotateX(-Math.PI / 2);
    scene.add(model, pool);
    return { item, model, pool, f, orientation };
  });
  return {
    draw(d: number | number[], time: number) {
      enamel.uniforms.clock.value = reduced ? 0 : time;
      const views = typeof d === "number" ? [d] : d;
      for (const { item, model, pool, f, orientation } of markers) {
        pool.visible = model.visible =
          !item.cooldown &&
          views.some((distance) => {
            const gap = item.d - distance;
            const ahead = gap - Math.round(gap / length) * length;
            return ahead > -3 && ahead < 165;
          });
        if (!model.visible) continue;
        model.geometry = shapes.get(item.kind)!;
        pool.material = shades.get(item.kind)!;
        const phase = reduced ? 0 : time * 2.7 + item.x;
        model.position.copy(f.at(item.x, 1.78 + 0.11 * Math.sin(phase)));
        model.quaternion.copy(orientation);
        model.rotateY(0.25 * Math.sin(phase * 0.65));
        model.rotateX(-0.12);
        model.scale.setScalar(1 + 0.035 * Math.sin(phase));
        pool.position.copy(f.at(item.x, 0.08));
      }
    },
    dispose() {
      for (const { model, pool } of markers) scene.remove(model, pool);
      for (const geo of shapes.values()) geo.dispose();
      for (const mat of shades.values()) mat.dispose();
      map.dispose();
      plane.dispose();
      enamel.dispose();
    },
  };
}
