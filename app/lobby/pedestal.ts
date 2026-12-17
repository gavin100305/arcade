import * as T from "three";

// The top of the turntable is the robot's ground plane.
export function pedestal(kart: boolean) {
  const base = new T.Group();
  const shell = new T.MeshStandardMaterial({color:0x302b29, roughness:.46});
  const top = new T.MeshStandardMaterial({color:0xffedce, roughness:.66});
  const trim = new T.MeshBasicMaterial({color:0xffce36, toneMapped:false});
  const radius = kart ? 1.45 : 1.04;
  function layer(profile: number[][], material: T.Material) {
    const points = profile.map(([r,y])=>new T.Vector2(radius*r,y));
    const mesh = new T.Mesh(new T.LatheGeometry(points,80),material);
    base.add(mesh);
    return mesh;
  }
  layer([[.91,-.166],[.975,-.156],[1,-.13],[1,-.099],[.974,-.09],[.974,-.057],[1,-.049],[1,-.033],[.986,-.014],[.945,-.006],[0,-.006]],shell);
  layer([[.98,-.096],[.98,-.054]],trim);
  // Darken the centre under the feet without a shadow-map pass per player.
  const deck = layer([[.938,-.007],[.928,0],[.75,0],[.4,0],[0,0]],top);
  const positions = deck.geometry.attributes.position;
  const shades = [];
  for (let i=0;i<positions.count;i++) {
    const distance = Math.hypot(positions.getX(i),positions.getZ(i))/radius;
    const shade = .42 + .58*T.MathUtils.smoothstep(distance,0,.75);
    shades.push(shade,shade,shade);
  }
  top.vertexColors = true;
  deck.geometry.setAttribute("color",new T.Float32BufferAttribute(shades,3));
  layer([[.881,.001],[.85,.001]],trim);
  return {
    base,
    ready(value:boolean) {
      top.color.setHex(value ? 0xffce27 : 0xffedce);
      trim.color.setHex(value ? 0xfff9bc : 0xffce36);
    },
    dispose() {
      for (const mesh of base.children) if (mesh instanceof T.Mesh) mesh.geometry.dispose();
      for (const material of [shell,top,trim]) material.dispose();
    },
  };
}
