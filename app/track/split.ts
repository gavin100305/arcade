import * as T from "three";
import { frame, length } from "./circuit";
import { driver } from "./drive";
import { effects } from "./effects";
import { pickupView } from "./pickup-view";
import { intro, round, viewport, type Pad, type Racer } from "./round";
import type { Impact } from "./physics";

export type Board = {
  time: number;
  stage: number;
  order: number[];
  done: boolean;
  left: number | null;
  rows: {
    x: number;
    y: number;
    speed: number;
    power: string;
    remaining: number;
    finish: number | null;
    hit: string;
  }[];
};
export type CouchOptions = {
  racers: Racer[];
  pads: Pad[];
  report: (data: Board) => void;
  impact: (hit: Impact) => void;
};
export function splitRace(scene: T.Scene, options: CouchOptions) {
  const { racers, pads } = options,
    n = racers.length;
  const race = round(n);
  const { cars } = race;
  const pickups = pickupView(scene, race.items);
  const drivers = racers.map((r, i) => ({
    kart: driver(scene, r.bot),
    camera: new T.PerspectiveCamera(56, 1, 0.18, 2600),
    fx: effects(scene),
    offset: cars[i].x,
    hit: "",
    until: 0,
  }));
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fly = new T.PerspectiveCamera(56, 1, 0.18, 2600);
  let reported = -1,
    lastStage = -1;
  return {
    get done() {
      return race.done;
    },
    get stage() {
      return race.stage;
    },
    draw(
      dt: number,
      aspect: number,
      render: (camera: T.PerspectiveCamera, rect: ReturnType<typeof viewport>, time: number) => void,
    ) {
      race.advance(
        dt,
        pads,
        (i, hit) => {
          const d = drivers[i];
          if (hit.strength > 2.5 && race.time >= d.until) {
            d.until = race.time + 0.5;
            d.hit = hit.kind === "kart" ? "BAM!" : "WHAM!";
            d.fx.hit(hit, cars[i].speed);
            options.impact(hit);
          }
        },
        () => {
          for (let i = 0; i < n; i++) drivers[i].kart.sample(cars[i]);
        },
      );
      const t = race.time;
      pickups.draw(
        cars.map((c) => c.d),
        t,
      );
      const opening = t < intro - 0.65 && !reduced;
      const rows = drivers.map((d, i) => {
        const car = cars[i],
          speed = Math.abs(car.speed);
        const { camera } = d;
        d.kart.draw(car, t, true);
        d.offset += (car.x - d.offset) * (1 - Math.exp(-10 * dt));
        const rect = viewport(n, i);
        camera.aspect = (aspect * rect.w) / rect.h;
        camera.fov = (n === 2 ? 47 : 59) + speed * 0.2;
        camera.position.copy(frame(car.d - 9 - speed * 0.027).at(d.offset, 4.45 + speed * 0.012));
        camera.lookAt(frame(car.d + 9 + speed * 0.08).at(car.x * 0.8 + car.slide * 0.12, 1.38));
        d.fx.draw(dt, car, camera);
        const point = frame(car.d).point;
        return {
          x: point.x,
          y: point.z,
          speed: Math.round(speed * 3.6),
          power: car.power ?? "",
          remaining: Math.ceil(car.remaining),
          finish: race.times[i],
          hit: t < d.until ? d.hit : "",
        };
      });
      if (opening) {
        const u = T.MathUtils.smoothstep(t, 0, intro - 0.65);
        const f = frame(-34);
        fly.aspect = aspect;
        fly.position.copy(f.at(-42 * (1 - u), 6 + 56 * (1 - u))).addScaledVector(f.forward, -13 - 75 * (1 - u));
        fly.lookAt(frame(-26 + 105 * (1 - u)).at(0, 1.5));
        render(fly, { x: 0, y: 0, w: 1, h: 1 }, t);
      } else {
        const transition = reduced ? 1 : T.MathUtils.smoothstep(t, intro - 0.65, intro);
        for (let i = 0; i < n; i++) {
          const { camera } = drivers[i];
          if (transition < 1) {
            camera.position.lerp(fly.position, 1 - transition);
            camera.quaternion.slerp(fly.quaternion, 1 - transition);
          }
          // A following kart between the camera and its driver would fill the screen.
          for (let j = 0; j < n; j++) {
            const diff = cars[j].d - cars[i].d;
            const gap = diff - Math.round(diff / length) * length;
            drivers[j].kart.visible(i === j || (!race.times[j] && (gap > -3.8 || gap < -14)));
          }
          render(camera, viewport(n, i), t);
        }
      }
      if (t - reported >= 0.08 || race.stage !== lastStage || race.done) {
        reported = t;
        lastStage = race.stage;
        options.report({
          time: t,
          stage: race.stage,
          order: race.order(),
          left: race.left,
          done: race.done,
          rows,
        });
      }
    },
    dispose() {
      pickups.dispose();
      drivers.forEach((d) => {
        d.kart.dispose();
        d.fx.dispose();
      });
    },
  };
}
