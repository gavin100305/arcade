import * as T from "three";
import { weather } from "./circuit";

// A linear HDR panorama for indirect light and glossy paint. The visible sky
// stays on the animated dome, so the environment map only needs low resolution.
export function cityEnvironment(scene: T.Scene) {
  const width = 256,
    height = 128;
  const pixels = new Uint16Array(width * height * 4);
  const night = weather === "night";
  const zenith = new T.Color(night ? 0x243768 : weather === "rain" ? 0x708ba8 : 0x80b7ea);
  const horizon = new T.Color(night ? 0x748cbc : 0xffebcc);
  const sky = new T.Color(),
    dir = new T.Vector3();
  const sun = new T.Vector3(-370, 680, 365).normalize();
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const theta = (x / width - 0.5) * 2 * Math.PI,
        altitude = (y / height - 0.5) * Math.PI;
      dir.set(Math.cos(theta) * Math.cos(altitude), Math.sin(altitude), Math.sin(theta) * Math.cos(altitude));
      sky.copy(horizon).lerp(zenith, Math.max(0, dir.y));
      const block = Math.floor(x / 8);
      if (dir.y < 0) sky.setHex(night ? 0x161927 : 0x444556);
      else if (dir.y < 0.51 + 0.31 * Math.sin(block * 37)) {
        sky.setHex(night ? 0x172645 : 0x55758b);
        if (night && x % 3 && y % 2 && Math.sin(x * 23 + y * 53) > 0.46)
          sky.setHex(block % 2 ? 0xffce86 : 0x99caff).multiplyScalar(4);
      } else if (weather === "day") sky.addScalar(39 * Math.pow(Math.max(0, dir.dot(sun)), 540));
      const at = 4 * (y * width + x);
      pixels[at] = T.DataUtils.toHalfFloat(sky.r);
      pixels[at + 1] = T.DataUtils.toHalfFloat(sky.g);
      pixels[at + 2] = T.DataUtils.toHalfFloat(sky.b);
      pixels[at + 3] = T.DataUtils.toHalfFloat(1);
    }
  const map = new T.DataTexture(pixels, width, height, T.RGBAFormat, T.HalfFloatType);
  map.mapping = T.EquirectangularReflectionMapping;
  map.needsUpdate = true;
  scene.environment = map;
  scene.environmentIntensity = night ? 0.32 : 0.28;
}
