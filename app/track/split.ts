import { seeded, type Feed } from "./snapshot";
import * as T from "three";
import { frame, length } from "./circuit";
import { panorama, ceremony, type Finale } from "./presentation";
import { driver } from "./drive";
import { effects } from "./effects";
import { pickupView } from "./pickup-view";
import type { Pad, Racer } from "../couch/shared";
import { intro, round, viewport } from "./round";
import type { Difficulty } from "./opponents";
import type { Impact, Vehicle } from "./physics";

export type Board = {
  time: number;
  finale: Finale | null;
  laps: number;
  stage: number;
  order: number[];
  done: boolean;
  left: number | null;
  rows: {
    d: number;
    lap: number;
    speed: number;
    slip: number;
    power: string;
    remaining: number;
    finish: number | null;
    hit: string;
  }[];
};
export type CouchOptions = {
  id?: string;
  solo?: Difficulty;
  views: number[];
  feed: Feed;
  laps: number;
  racers: Racer[];
  pads: Pad[];
  report: (data: Board) => void;
  impact: (hit: Impact) => void;
};
export function splitRace(scene: T.Scene, options: CouchOptions) {
  const { racers, pads, views, feed } = options,
    n = racers.length;
  const race = round(n, options.laps, options.id ? seeded(options.id) : Math.random, options.solo);
  const { cars } = race;
  const pickups = pickupView(scene, race.items);
  const drivers = racers.map((r, i) => ({
    kart: driver(scene, r.bot),
    camera: new T.PerspectiveCamera(56, 1, 0.18, 2600),
    fx: effects(scene),
    offset: cars[i].x,
    look: 0,
    hit: "",
    until: 0,
  }));
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fly = new T.PerspectiveCamera(56, 1, 0.18, 2600);
  let awards: ReturnType<typeof ceremony> | undefined;
  let post = 0;
  let lastFrame: Feed["frame"];
  let age = 0;
  feed.capture = () => ({
    time: race.time,
    post,
    left: race.left,
    paused: feed.paused,
    countdown: feed.countdown,
    waiting: feed.waiting,
    cars,
    times: race.times,
    completed: race.completed,
    hits: drivers.map((d) => [d.until, d.hit]),
    items: race.items.map((p) => [p.x, p.kind, p.cooldown]),
  });
  let finale: Finale | null = null;
  let reportAge = 0;
  let reported = -1,
    lastStage = -1;
  return {
    get done() {
      return finale === "results";
    },
    skip() {
      if (race.done && awards) post = awards.end;
      else race.skipIntro();
    },
    get stage() {
      return race.stage;
    },
    draw(
      dt: number,
      aspect: number,
      render: (camera: T.PerspectiveCamera, rect: ReturnType<typeof viewport>, time: number, car?: Vehicle) => void,
    ) {
      if (feed.remote) {
        const f = feed.frame;
        if (f) {
          age = f.time === lastFrame?.time ? age + dt : 0;
          lastFrame = f;
          race.follow(f, dt, age, pads, feed.localInputs);
          post = f.post;
          drivers.forEach((driver, i) => {
            [driver.until, driver.hit] = f.hits[i];
            driver.kart.sample(cars[i]);
          });
        }
      } else
        race.advance(
          dt,
          pads,
          (i, hit) => {
            const d = drivers[i];
            if (hit.strength > 2.5 && race.time >= d.until) {
              d.until = race.time + 0.5;
              d.hit = hit.kind === "kart" ? "BAM!" : "WHAM!";
              d.fx.hit(hit, cars[i].speed);
              if (!options.solo || i === 0) options.impact(hit);
            }
          },
          () => {
            for (let i = 0; i < n; i++) drivers[i].kart.sample(cars[i]);
          },
        );
      const t = race.time;
      const order = race.order(lastFrame?.cars);
      const winner = order[0];
      if (race.done) {
        awards ??= ceremony(scene, reduced, options.id ? seeded("dance" + options.id) : Math.random);
        if (!feed.remote) post = Math.min(awards.end, post + dt);
        finale = post >= awards.end ? "results" : post < 3 ? "winner" : post < 7 ? "dance" : "podium";
      }
      pickups.draw(race.done ? [] : cars.map((c) => c.d), t);
      const opening = t < intro - 0.65;
      const rows = drivers.map((d, i) => {
        const car = cars[i],
          speed = Math.abs(car.speed);
        const { camera } = d;
        if (!race.done) d.kart.draw(car, t, true, i === winner && race.times[i] !== null);
        else d.kart.draw(car, t, false);
        d.offset += (car.x - d.offset) * (1 - Math.exp(-10 * dt));
        const rect = viewport(views.length, Math.max(0, views.indexOf(i)));
        camera.aspect = (aspect * rect.w) / rect.h;
        camera.fov = (views.length === 2 ? 47 : 59) + speed * 0.2;
        camera.position.copy(frame(car.d - 9 - speed * 0.027).at(d.offset, 4.45 + speed * 0.012));
        const lead = reduced ? 0 : Math.min(1, speed / 18) * (car.steer * 1.4 + car.slide * 0.13);
        d.look += (lead - d.look) * (1 - Math.exp(-8 * dt));
        camera.lookAt(frame(car.d + 9 + speed * 0.1).at(car.x * 0.85 + d.look, 1.38));
        if (!race.done && race.times[i] !== null) {
          const a = reduced ? 0 : Math.sin(t * 0.7) * 0.65;
          const finish = frame(car.d);
          camera.position
            .copy(finish.at(car.x + Math.sin(a) * 6, 1.7))
            .addScaledVector(finish.forward, 6 * Math.cos(a));
          camera.lookAt(finish.at(car.x, 1.35));
        }
        d.fx.draw(dt, car, camera);

        return {
          d: car.d,
          lap: Math.min(options.laps, race.completed[i] + 1),
          speed: Math.round(speed * 3.6),
          slip: Math.min(1, speed / 9) * Math.min(1, car.drift + Math.max(0, Math.abs(car.slide)-6)*0.1 +
            Math.max(0, -car.acceleration-13)*0.05),
          power: car.power ?? "",
          remaining: Math.ceil(car.remaining),
          finish: race.times[i],
          hit: t < d.until ? d.hit : "",
        };
      });
      fly.aspect = aspect;
      if (awards) {
        if (post < 3) {
          const u = reduced ? 0.5 : post / 3;
          const car = cars[winner];
          const distance = 6 + 31 * u - 8 * u * u;
          const hero = {
            ...car,
            d: distance,
            x: car.x * (1 - u) * 0.6,
            spin: car.spin + distance,
            roll: 0,
            heading: 0,
            steer: 0,
            power: null,
            remaining: 0,
          };
          drivers[winner].kart.draw(hero, t + post, true, true);
          const finish = frame(distance);
          fly.fov = 43;
          fly.position.copy(finish.at(hero.x - 4 + 5 * u, 1.15 + u)).addScaledVector(finish.forward, 5.5 + u);
          fly.lookAt(finish.at(hero.x, 1.25));
        } else {
          const podium = order
            .filter((i) => options.solo || race.times[i] !== null)
            .slice(0, 3)
            .map((i) => drivers[i].kart);
          awards.dance(fly, post, podium);
        }
        render(fly, { x: 0, y: 0, w: 1, h: 1 }, t + post);
      } else if (opening) {
        panorama(fly, t, reduced);
        render(fly, { x: 0, y: 0, w: 1, h: 1 }, t);
      } else {
        const transition = reduced ? 1 : T.MathUtils.smoothstep(t, intro - 0.65, intro);
        for (const [slot, i] of views.entries()) {
          const { camera } = drivers[i];
          const rect = viewport(views.length, slot);
          if (transition < 1) {
            // Start on each panel's exact crop of the common flyover, then
            // widen the crop and pull each lens behind its own driver.
            const h = rect.h + (1 - rect.h) * transition;
            const w = h * camera.aspect;
            const fullWidth = aspect + (camera.aspect - aspect) * transition;
            camera.setViewOffset(
              fullWidth,
              1,
              (fullWidth - w) * (rect.x ? 1 : 0),
              (1 - h) * (rect.y ? 1 : 0),
              w,
              h,
            );
            camera.fov = fly.fov + (camera.fov - fly.fov) * transition;
            camera.position.lerp(fly.position, 1 - transition);
            camera.quaternion.slerp(fly.quaternion, 1 - transition);
          } else if (camera.view?.enabled) camera.clearViewOffset();
          // A following kart between the camera and its driver would fill the screen.
          for (let j = 0; j < n; j++) {
            const diff = cars[j].d - cars[i].d;
            const gap = diff - Math.round(diff / length) * length;
            drivers[j].kart.visible(i === j || (!race.times[j] && (gap > -3.8 || gap < -14)));
          }
          render(camera, rect, t, race.times[i] === null ? cars[i] : undefined);
        }
      }
      reportAge += dt;
      const localMotion = feed.remote && feed.localInputs?.size && !finale && t >= intro;
      if (
        t + post - reported >= 0.08 ||
        (localMotion && reportAge >= 0.06) ||
        race.stage !== lastStage ||
        finale === "results"
      ) {
        reportAge = 0;
        reported = t + post;
        lastStage = race.stage;
        options.report({
          time: t,
          stage: race.stage,
          order,
          laps: options.laps,
          finale,
          left: race.left,
          done: finale === "results",
          rows,
        });
      }
    },
    dispose() {
      awards?.dispose();
      pickups.dispose();
      drivers.forEach((d) => {
        d.kart.dispose();
        d.fx.dispose();
      });
    },
  };
}
