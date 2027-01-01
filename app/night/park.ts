import { rides } from "./rides";
import * as T from "three";
import { coaster } from "./coaster";
import { mount, shadow } from "./stage";

export function create(canvas: HTMLCanvasElement) {
  return mount(canvas, (scene, camera) => {
    camera.position.set(0, 9, 30);
    camera.lookAt(0,0,0);
    const park = new T.Group();
    park.scale.setScalar(8 / 11.5);
    scene.add(park);
    shadow(park,0,-4.38,0,25.8,12,.46);
    for (const [y,r,color] of [[-4.05,1,0x126966],[-3.83,.995,0x49c5aa]]) {
      const ground = new T.Mesh(new T.CylinderGeometry(r,r,.27,80),new T.MeshStandardMaterial({color}));
      ground.position.y=y;
      ground.scale.set(11.36,1,5.18);
      park.add(ground);
    }
    const race = coaster(park);
    const animate = rides(park);
    return { frame(t,dt,reduced) { race(reduced ? 0 : dt); animate(reduced ? 0 : t); } };
  });
}
