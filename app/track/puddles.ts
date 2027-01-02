import * as T from "three";
import { Reflector } from "three/addons/objects/Reflector.js";
import { frame, halfWidthAt, length } from "./circuit";

// Periodic noise shared by the tyre simulation and asphalt shader. The
// integer repeat count keeps both sides of the finish line continuous.
const field = new Uint8Array(64 * 64);
let seed = 85;
for (let i = 0; i < field.length; i++) {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  field[i] = seed >>> 24;
}
export const repeats = () => Math.round(length / 128);
export function standingWater(d: number, lateral: number) {
  const x = (lateral / halfWidthAt(d) + 1) * 8 - .5;
  const y = d / length * repeats() * 64 - .5;
  const a = Math.floor(x), b = Math.floor(y);
  const row = (j: number) => {
    const index = (j & 63) * 64;
    return T.MathUtils.lerp(field[index + (a & 63)], field[index + ((a + 1) & 63)], x - a);
  };
  return T.MathUtils.smoothstep(T.MathUtils.lerp(row(b), row(b+1), y-b) / 255, .55, .76);
}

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
