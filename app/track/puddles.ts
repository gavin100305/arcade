import * as T from "three";
import { Reflector } from "three/addons/objects/Reflector.js";
import { frame } from "./circuit";

import { field, repeats } from "./water-depth";
export { standingWater } from "./water-depth";

export function puddles(compact: boolean) {
  const noise = new T.DataTexture(field, 64, 64, T.RedFormat);
  noise.wrapS = noise.wrapT = T.RepeatWrapping;
  noise.minFilter = noise.magFilter = T.LinearFilter;
  noise.needsUpdate = true;
  const mirror = new Reflector(new T.BufferGeometry(), {
    textureWidth: compact ? 256 : 480, textureHeight: compact ? 144 : 270, multisample: 0,
  });
  const projection = new T.Matrix4();
  const strength = { value: 0 };
  const axis = new T.Vector3(0, 0, 1);
  return {
    uniforms: {
      rainField: { value: noise }, rainRepeats: { value: repeats() },
      reflection: { value: mirror.getRenderTarget().texture },
      mirrorProjection: { value: projection }, mirrorStrength: strength,
    },
    // One local plane per camera, tangent to the banked road. The main
    // pass fades the result before a distant crest can break alignment.
    capture(renderer: T.WebGLRenderer, scene: T.Scene, eye: T.Camera, distance?: number) {
      strength.value = 0;
      if (distance === undefined) return;
      const f = frame(distance + 2);
      const height = eye.position.clone().sub(f.point).dot(f.up);
      if (height <= 0 || height > 16) return;
      mirror.position.copy(f.point);
      mirror.quaternion.setFromUnitVectors(axis, f.up);
      mirror.updateMatrixWorld();
      eye.updateMatrixWorld();
      mirror.onBeforeRender(renderer, scene, eye, mirror.geometry, mirror.material as T.Material, null!);
      projection.multiplyMatrices(mirror.camera.projectionMatrix, mirror.camera.matrixWorldInverse);
      strength.value = 1;
    },
    dispose() {
      noise.dispose();
      mirror.geometry.dispose();
      mirror.dispose();
    },
  };
}
