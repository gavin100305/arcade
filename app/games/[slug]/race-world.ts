import { tourLane } from "../../track/traffic";
import * as T from "three";
import { pose } from "../../characters/pose";
import { selectCircuit, frame, length } from "../../track/circuit";
import { kit, basis } from "../../track/kit";
import { road } from "../../track/road";
import { gantry } from "../../track/gantry";
import { keys } from "../../track/keys";
import { cityCars } from "../../track/city-cars";
import { city } from "../../track/city";
import { canyon } from "../../track/canyon";
import { kitsune } from "../../track/kitsune";
import { atmosphere } from "../../track/sky";
import { crowd } from "../../track/crowd";
import { features } from "../../track/features";
import type { TrackId } from "@/lib/pairing/lobby";
import type { Shot } from "./theatre";

export function race(scene: T.Scene, track: TrackId) {
  selectCircuit(track);
  const fog = (scene.fog = new T.FogExp2(0xccecff, 0.0017));
  scene.background = new T.Color(0xbdeeff);
  const fill = new T.HemisphereLight(0xfffaff, 0xa7bade, 1.63),
    sun = new T.DirectionalLight(0xffefcf, 2.08);
  sun.position.set(-370, 680, 365);
  scene.add(fill, sun);
  const world = kit(scene);
  road(world);
  gantry(world)(6);
  const sky = atmosphere(scene, track, sun, fill, fog);
  const traffic = track === "city" ? cityCars(scene) : undefined;
  const terrain = { keys, kitsune, canyon, city }[track](world);
  const fans = crowd(scene, features(world));
  world.finish(180);
  let d = -42;
  return {
    dispose: () => fans.dispose(),
    draw({ camera, t, dt, venue, play, lesson, hero, pan, orbit, entry, aerial }: Shot) {
      const speed = 9 + venue * 19 + play * 12;
      d = (d + dt * speed) % length;
      const f = frame(d);
      const lane = tourLane(d,t);
      hero.root.scale.setScalar(1.23);
      hero.root.position.copy(f.at(lane, 0.05));
      hero.root.quaternion.copy(basis(f));
      hero.root.rotateY(Math.PI);
      hero.settings.steering = T.MathUtils.clamp(-f.right.dot(frame(d + 11).forward) * 1.6, -1, 1);
      pose(hero.bot, hero.settings, t);
      for (const axle of hero.bot.kart!.axles) axle.spin.rotation.x = d / (1.23 * axle.radius);
      const angle =
        0.63 +
        orbit +
        pan * 0.48 +
        Math.sin(t * 0.53) * 0.19 +
        entry * 0.65 +
        venue * 1.65 +
        play * 2.5 +
        lesson * 0.8;
      const radius = 6.15 + entry * 4 + venue * (track === "city" ? 4 : 26) + play * 2.4;
      const rise = 2.1 + venue * 20 + play * 1.4 + entry * 3 + lesson * 0.42;
      const high = venue * aerial;
      camera.position
        .copy(f.at(lane + Math.sin(angle) * radius, rise))
        .addScaledVector(f.forward, Math.cos(angle) * radius);
      camera.position.lerp(new T.Vector3(135 * Math.sin(t * 0.12 + orbit), 1040, 195), high);
      camera.lookAt(
        f
          .at(lane, 1.1)
          .addScaledVector(f.forward, venue * 6 + play * 3)
          .lerp(new T.Vector3(0, 0, 0), high),
      );
      fog.density = 0.0017 - 0.00127 * high;
      traffic?.(t, camera);
      fans.update(t, camera);
      sky(t, camera);
      terrain(t, camera);
    },
  };
}
