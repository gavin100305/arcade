import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { frame, length } from "./circuit";
import { basis, paint } from "./kit";
import { powers, type Pickup, type Power } from "./pickups";

const colors = { Boost: "#ffbf12", Shield: "#35ceff", Grip: "#64ed91" };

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
  const geometry = mergeGeometries(pieces);
  for (const piece of pieces) piece.dispose();
  return geometry;
}

export function pickupView(scene: T.Scene, items: Pickup[]) {
  const shapes = new Map(powers.map((k) => [k, sculpt(k)]));
  const enamel = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.12 });
  const map = paint(128, 128, (c) => {
    const shade = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    shade.addColorStop(0, "#fff");
    shade.addColorStop(0.42, "#ffffff99");
    shade.addColorStop(1, "#ffffff00");
    c.fillStyle = shade;
    c.fillRect(0, 0, 128, 128);
  });
  const shades = new Map(
    powers.map((k) => [
      k,
      new T.MeshBasicMaterial({ color: colors[k], map, transparent: true, opacity: 0.72, depthWrite: false }),
    ]),
  );
  const plane = new T.PlaneGeometry(3.6, 2.8);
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
    draw(d: number, time: number) {
      for (const { item, model, pool, f, orientation } of markers) {
        const gap = item.d - d;
        const ahead = gap - Math.round(gap / length) * length;
        pool.visible = model.visible = !item.cooldown && ahead > -3 && ahead < 165;
        if (!model.visible) continue;
        model.geometry = shapes.get(item.kind)!;
        pool.material = shades.get(item.kind)!;
        const phase = time * 3 + item.x;
        model.position.copy(f.at(item.x, 1.54 + 0.12 * Math.sin(phase)));
        model.quaternion.copy(orientation);
        model.rotateY(0.42 * Math.sin(phase * 0.65));
        model.rotateX(-0.12);
        if (item.kind === "Grip") model.rotateZ(time * 1.6);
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
export function aura(root: T.Group) {
  const jets = new T.Group(),
    tracks = new T.Group();
  for (const side of [-1, 1]) {
    const jet = new T.Group();
    jet.position.set(side * 0.47, 0.448, -1.56);
    for (const [radius, length, color] of [
      [0.11, 1.7, 0xff7516],
      [0.08, 1.24, 0xffed57],
      [0.055, 0.72, 0xfffbe6],
    ]) {
      const flame = new T.Mesh(
        new T.ConeGeometry(radius, length, 10),
        new T.MeshBasicMaterial({
          color,
          transparent: true,
          opacity: 0.8,
          depthWrite: false,
          blending: T.AdditiveBlending,
        }),
      );
      flame.rotation.x = -Math.PI / 2;
      flame.position.z = -length / 2;
      jet.add(flame);
    }
    jets.add(jet);
    for (let i = 0; i < 5; i++) {
      const stripe = new T.Mesh(
        new T.PlaneGeometry(0.33, 0.19),
        new T.MeshBasicMaterial({
          color: colors.Grip,
          transparent: true,
          opacity: 0.9 - i * 0.16,
          depthWrite: false,
        }),
      );
      stripe.rotation.x = -Math.PI / 2;
      stripe.position.set(side * 1.04, 0.035, -1.2 - i * 0.32);
      tracks.add(stripe);
    }
  }
  const bubble = new T.Mesh(
    new T.SphereGeometry(1.67, 24, 16),
    new T.MeshBasicMaterial({ color: colors.Shield, transparent: true, opacity: 0.21, depthWrite: false }),
  );
  bubble.scale.z = 1.32;
  bubble.position.y = 0.85;
  root.add(jets, tracks, bubble);
  return {
    draw(power: Power | null, time: number) {
      jets.visible = power === "Boost";
      tracks.visible = power === "Grip";
      if (jets.visible) jets.children.forEach((jet, i) => (jet.scale.z = 1 + 0.16 * Math.sin(time * 31 + i * 3)));
      if (tracks.visible) tracks.position.z = -((time * 6) % 0.32);
      bubble.visible = power === "Shield";
    },
    dispose() {
      root.remove(jets, tracks, bubble);
      for (const part of [jets, tracks, bubble])
        part.traverse((mesh) => {
          if (mesh instanceof T.Mesh) {
            mesh.geometry.dispose();
            mesh.material.dispose();
          }
        });
    },
  };
}
