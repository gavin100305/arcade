import * as T from "three";
import { circuit, halfWidthAt, weather } from "./circuit";
import { standingWater } from "./puddles";
import { tyreWater } from "./tyre-water";

// Local coordinates keep each fleck fixed to its panel or spinning wheel.
// The height mask protects the driver's face, lights and race number.
function mudFinish(root: T.Group) {
  const amount = { value: 0 };
  const local = { value: new T.Matrix4() };
  const clay = { value: new T.Color(circuit === "canyon" ? 0xa85027 : 0x875031) };
  const materials = new Set<T.MeshStandardMaterial>();
  root.traverse(part => {
    if (part instanceof T.Mesh && part.material instanceof T.MeshStandardMaterial) materials.add(part.material);
  });
  for (const mat of materials) {
    mat.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, { mudAmount: amount, kartLocal: local, clay });
      shader.vertexShader = "uniform mat4 kartLocal; varying vec3 panel, kartPoint;\n" + shader.vertexShader.replace(
        "#include <project_vertex>",
        `#include <project_vertex>
        panel = position;
        kartPoint = (kartLocal*modelMatrix*vec4(transformed,1.)).xyz;`,
      );
      shader.fragmentShader = `
        varying vec3 panel, kartPoint;
        uniform float mudAmount;
        uniform vec3 clay;
        float flecks(vec3 p) {
          vec3 cell = fract(floor(p)*vec3(.1031,.103,.0973));
          cell += dot(cell,cell.yzx+33.33);
          float h = fract((cell.x+cell.y)*cell.z);
          vec3 r = fract(p)-.5+.26*(cell-floor(cell)-.5);
          return h*(1.-smoothstep(.18,.49,length(r)));
        }
      ` + shader.fragmentShader.replace("#include <roughnessmap_fragment>", `
        #include <roughnessmap_fragment>
        float low = 1.-smoothstep(.29,1.25,kartPoint.y);
        float plate = max(abs(kartPoint.x)/.225,abs(kartPoint.y-.61)/.14);
        low *= mix(1.,smoothstep(1.,1.25,plate),step(1.41,-kartPoint.z));
        float spots = flecks(panel*8.2+4.)+.77*flecks(panel*21.+13.)+.45*flecks(panel*44.);
        float mud = smoothstep(.78,.92,spots + .51*low + .43*mudAmount)*low*smoothstep(0.,.28,mudAmount);
        diffuseColor.rgb = mix(diffuseColor.rgb,clay*(.64+.66*spots),mud);
        roughnessFactor = mix(roughnessFactor*.82,.63,mud);
      `).replace("#include <metalnessmap_fragment>", `
        #include <metalnessmap_fragment>
        metalnessFactor *= 1.-mud;
      `);
    };
  }
  return (deposit: number) => {
    root.updateMatrix();
    local.value.copy(root.matrix).invert();
    amount.value = Math.min(1, amount.value + deposit);
  };
}

export function wetKart(scene: T.Scene, root: T.Group) {
  if (weather !== "rain") return;
  const dirt = mudFinish(root);
  const spray = tyreWater(scene);
  let previous: number | undefined;
  return {
    draw(time: number, d: number, x: number, speed: number, slide = 0, heading = 0) {
      const dt = previous === undefined ? 0 : T.MathUtils.clamp(time - previous, 0, .1);
      previous = time;
      const shoulder = T.MathUtils.smoothstep(Math.abs(x) + 1.3, halfWidthAt(d) - 2, halfWidthAt(d));
      const water = Math.max(standingWater(d-1.2,x-1.28), standingWater(d-1.2,x+1.28));
      const grit = .0011 + .0025 * water + .009 * shoulder + Math.min(.004, Math.abs(slide)*.00055);
      dirt(dt * Math.abs(speed) * grit);
      spray.draw(dt, d, x, speed, slide, heading);
    },
    hide() { previous = undefined; spray.hide(); },
    dispose: spray.dispose,
  };
}
