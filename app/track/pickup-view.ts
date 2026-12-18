import * as T from "three";
import { frame, length } from "./circuit";
import { basis, paint } from "./kit";
import { powers, type Pickup, type Power } from "./pickups";

const colors = { Boost: "#ffce22", Shield: "#48dcff", Grip: "#68ff9d" };
const icons = {
  Boost: "M131 41 L71 137 H116 L102 199 L170 100 H124 L144 41 Z",
  Shield: "M120 53 L175 76 Q176 159 120 188 Q64 159 65 76 Z M120 76 V160 Q151 138 153 91 Z",
  Grip: "M68 73 L113 51 V81 L68 103 Z M127 51 L172 73 V103 L127 81 Z M68 117 L113 95 V125 L68 147 Z M127 95 L172 117 V147 L127 125 Z M68 161 L113 139 V169 L68 191 Z M127 139 L172 161 V191 L127 169 Z",
};
function badge(kind: Power) {
  const map = paint(240, 240, (c) => {
    const color = colors[kind];
    for (const [r, fill] of [
      [117, "#11223c"],
      [109, "white"],
      [101, color],
      [89, "#11223c"],
    ] as const) {
      c.beginPath();
      c.arc(120, 120, r, 0, Math.PI * 2);
      c.fillStyle = fill;
      c.fill();
    }
    c.fillStyle = color;
    c.fill(new Path2D(icons[kind]), "evenodd");
  });
  return {
    sprite: new T.SpriteMaterial({ map, depthWrite: false }),
    ring: new T.MeshBasicMaterial({ color: colors[kind], side: T.DoubleSide }),
  };
}
export function pickupView(scene: T.Scene, items: Pickup[]) {
  const materials = new Map(powers.map((k) => [k, badge(k)]));
  const geometry = new T.RingGeometry(0.84, 1.06, 32);
  const markers = items.map((item) => {
    const mat = materials.get(item.kind)!;
    const sprite = new T.Sprite(mat.sprite);
    sprite.scale.setScalar(2.48);
    const ring = new T.Mesh(geometry, mat.ring);
    const f = frame(item.d);
    ring.quaternion.copy(basis(f));
    ring.rotateX(-Math.PI / 2);
    scene.add(sprite, ring);
    return { item, sprite, ring, f };
  });
  return {
    draw(d: number, time: number) {
      for (const { item, sprite, ring, f } of markers) {
        const gap = item.d - d;
        const ahead = gap - Math.round(gap / length) * length;
        ring.visible = sprite.visible = !item.cooldown && ahead > -4 && ahead < 165;
        if (!ring.visible) continue;
        const mat = materials.get(item.kind)!;
        sprite.material = mat.sprite;
        ring.material = mat.ring;
        sprite.position.copy(f.at(item.x, 1.68 + 0.14 * Math.sin(time * 4 + item.x)));
        ring.position.copy(f.at(item.x, 0.08));
      }
    },
    dispose() {
      for (const { sprite, ring } of markers) scene.remove(sprite, ring);
      geometry.dispose();
      for (const { sprite, ring } of materials.values()) {
        sprite.map?.dispose();
        sprite.dispose();
        ring.dispose();
      }
    },
  };
}
export function aura(root: T.Group) {
  const ring = new T.Mesh(new T.RingGeometry(1.16, 1.28, 48), new T.MeshBasicMaterial({ side: T.DoubleSide }));
  ring.scale.y = 1.49;
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.09;
  const bubble = new T.Mesh(
    new T.SphereGeometry(1.67, 24, 16),
    new T.MeshBasicMaterial({ color: colors.Shield, transparent: true, opacity: 0.21, depthWrite: false }),
  );
  bubble.scale.z = 1.32;
  bubble.position.y = 0.85;
  root.add(ring, bubble);
  return {
    draw(power: Power | null) {
      ring.visible = !!power;
      if (power) ring.material.color.set(colors[power]);
      bubble.visible = power === "Shield";
    },
    dispose() {
      root.remove(ring, bubble);
      for (const mesh of [ring, bubble]) {
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
    },
  };
}
