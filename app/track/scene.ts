import { tourLane } from "./traffic";
import { onTV, tvPixels } from "../tv/graphics";
import { renderScale } from "../render-scale";
import { green } from "./round";
import { cityEnvironment } from "./city-environment";
import { citySpeed } from "./city-speed";
import { cityCars } from "./city-cars";
import { city } from "./city";
import { canyon } from "./canyon";
import { splitRace, type CouchOptions } from "./split";
import type { Vehicle } from "./physics";
import { gantry } from "./gantry";
import * as T from "three";
import { buildRobot } from "../characters/robot";
import { defaults, pose } from "../characters/pose";
import { atmosphere } from "./sky";
import { kitsune } from "./kitsune";
import { circuit, weather as mode, frame, length } from "./circuit";
import { kit, V, basis } from "./kit";
import { speedLines, featherShadow, racePennants, showers, nightMarkers } from "./race-finish";
import { keys, palmMaterial } from "./keys";
import { puddles } from "./puddles";
import { wetKart } from "./wet-kart";
import { road } from "./road";
import { practice, type Controls } from "./drive";
import { crowd } from "./crowd";
import { features } from "./features";

export type View = "Flyover" | "Kart" | "Circuit" | "Stands";
export function createTour(
  canvas: HTMLCanvasElement,
  progress: (d: number, cars?: readonly Vehicle[]) => void,
) {
  const tv = onTV();
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: !tv,
    alpha: false,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(tv ? 1 : Math.min(devicePixelRatio, 1.6));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  const scene = new T.Scene();
  if (circuit === "city") cityEnvironment(scene);
  scene.background = new T.Color(0xbdeeff);
  const fog = new T.FogExp2(0xccecff, 0.00172);
  scene.fog = fog;
  const camera = new T.PerspectiveCamera(58, 1, 0.18, 2600);
  const fill = new T.HemisphereLight(0xfffaff, 0xa7bade, 1.63);
  scene.add(fill);
  const sun = new T.DirectionalLight(0xffefcf, 2.08);
  if (circuit === "keys") sun.position.set(690, 390, -235);
  else sun.position.set(-370, 680, 365);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -425, right: 425, top: 425, bottom: -425, near: 50, far: 1400 });
  sun.shadow.mapSize.setScalar(Math.min(renderer.capabilities.maxTextureSize, 4096));
  sun.shadow.normalBias = 0.16;
  sun.shadow.bias = -0.00012;
  scene.add(sun);
  const world = kit(scene);
  const rainClock = { value: 0 };
  const water = mode === "rain" || (mode === "night" && circuit === "city") ? puddles(tv) : undefined;
  const headlights = road(world, rainClock, water);
  const lights = gantry(world);
  const weather = atmosphere(scene, circuit, sun, fill, fog);
  const landscape = { kitsune, keys, canyon, city }[circuit](world);
  const traffic = circuit === "city" ? cityCars(scene) : undefined;
  const blur = circuit === "city" && !tv ? citySpeed(renderer) : undefined;
  const rush = blur ? undefined : speedLines(scene);
  const rain = mode === "rain" ? showers(scene, rainClock) : undefined;
  if (mode === "night" && circuit !== "city") nightMarkers(world);
  function sky(time: number, eye: T.Camera, speed = 0, metres?: number) {
    rush?.(time, speed);
    const d = (((metres ?? 0) % length) + length) % length;
    const covered = circuit === "city" && d > 2390 && d < 2665;
    rain?.(time, covered);
    weather(time, eye);
    landscape(time, eye);
  }
  const spectators = crowd(scene, features(world));
  if (circuit !== "kitsune" && circuit !== "city") racePennants(world);
  world.finish(180, circuit === "keys" ? palmMaterial() : undefined);
  const kart = buildRobot("bolt"),
    settings = defaults("bolt");
  settings.motion = "Idle";
  settings.face = "Focused";
  kart.root.scale.setScalar(1.23);
  scene.add(kart.root);
  const wet = wetKart(scene, kart.root);
  const shadow = new T.Mesh(
    new T.CircleGeometry(1, 32),
    new T.MeshBasicMaterial({ color: 0x101423, transparent: true, opacity: 0.46 }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.set(1.23, 1.7, 1);
  shadow.position.y = 0.035;
  featherShadow(shadow);
  kart.root.add(shadow);
  let split: ReturnType<typeof splitRace> | undefined;
  let session: ReturnType<typeof practice> | undefined;
  const quality = renderScale();
  const size = new T.Vector2();
  function resizeBuffer(w: number, h: number) {
    const scale = tv
      ? quality.ratio(w, h, 1, tvPixels)
      : split
        ? quality.ratio(w, h, Math.min(1, devicePixelRatio), 1600 * 1000)
        : Math.min(devicePixelRatio, 1.6);
    renderer.setDrawingBufferSize(w, h, scale);
    size.set(w, h);
    camera.aspect = w / h;
  }
  let distance = -34,
    playing = false,
    view: View = "Kart",
    time = 0,
    raf = 0,
    last = 0,
    orbit = 0;
  let frames = 0,
    since = 0,
    fps = 0;
  function draw(now: number) {
    if (!since) since = now;
    if (now - since >= 750) {
      fps = Math.round((frames * 1000) / (now - since));
      frames = 0;
      since = now;
    }
    frames++;
    raf = 0;
    const dt = last ? Math.min(split?.done ? 0 : split ? 0.2 : 0.09, (now - last) / 1000) : 0;
    last = now;
    if (split) {
      if (playing && quality.sample(dt)) resizeBuffer(size.x, size.y);
      renderer.setScissorTest(true);
      split.draw(playing ? dt : 0, camera.aspect, (eye, rect, t, car) => {
        const left = Math.round(size.x * rect.x),
          bottom = Math.round(size.y * (1 - rect.y - rect.h));
        const width = Math.round(size.x * (rect.x + rect.w)) - left,
          height = Math.round(size.y * (1 - rect.y)) - bottom;
        renderer.setViewport(left, bottom, width, height);
        renderer.setScissor(left, bottom, width, height);
        fog.density = eye.position.y > 100 ? 0.00112 : 0.00172;
        lights(split!.stage);
        eye.updateProjectionMatrix();
        spectators.update(t, eye);
        headlights(car?.d, car?.x, car?.heading);
        traffic?.(t - green, eye);
        sky(t, eye, car?.speed, car?.d);
        eye.layers.enable(1);
        water?.capture(renderer, scene, eye, car?.d);
        renderer.render(scene, eye);
        blur?.draw(car?.speed);
      });
      renderer.setScissorTest(false);
      renderer.setViewport(0, 0, size.x, size.y);
      if (playing && !split.done) request();
      return;
    }
    let tourSpeed = 0;
    if (playing) {
      time += dt;
      if (!session && view === "Circuit") orbit += dt * 0.12;
      else if (!session && view !== "Stands") {
        // Brake before the apex and unwind through the exit.
        const turn = frame(distance - 5).forward.angleTo(frame(distance + 27).forward);
        tourSpeed = (view === "Flyover" ? 39 : 41) / (1 + 1.65 * turn);
        distance += dt * tourSpeed;
      }
    }
    const lane = session ? 0 : tourLane(distance, time);
    camera.fov = camera.aspect < 1 ? 76 : 58;
    if (session) {
      fog.density = 0.00172;
      distance = session.draw(playing ? dt : 0, time, camera);
    } else {
      const f = frame(distance);
      kart.root.position.copy(f.at(lane, 0.055));
      kart.root.quaternion
        .copy(basis(f))
        .multiply(new T.Quaternion().setFromAxisAngle(new V(0, 1, 0), Math.PI));
      settings.steering = T.MathUtils.clamp(-f.right.dot(frame(distance + 11).forward) * 1.6, -1, 1);
      pose(kart, settings, time);
      wet?.draw(time, distance, lane, tourSpeed);
      for (const axle of kart.kart!.axles) axle.spin.rotation.x = distance / (1.23 * axle.radius);
      if (view === "Stands") {
        const focus = frame(-33 + Math.sin(time * 0.32) * 11);
        if (circuit === "city") {
          camera.position.copy(focus.at(9.2, 2.25));
          camera.lookAt(frame(38).at(0, 3));
        } else {
          camera.position.copy(focus.at(10, 4.65)).addScaledVector(focus.forward, -2.7);
          camera.lookAt(focus.at(17, 4.48));
        }
        fog.density = 0.00172;
      } else if (view === "Circuit") {
        const radius = 430;
        camera.position.set(
          -25 + Math.sin(orbit) * radius,
          Math.max(545, 690 / camera.aspect),
          Math.cos(orbit) * radius,
        );
        camera.lookAt(-25, 0, 0);
        fog.density = 0.00052;
      } else {
        fog.density = view === "Kart" ? 0.00172 : 0.00138;
        if (view === "Kart") {
          camera.position.copy(frame(distance - 8.8).at(lane, 3.95));
          camera.lookAt(frame(distance + 10).at(lane * .75, 1.4));
        } else {
          if (circuit === "city") {
            const m = ((distance % length) + length) % length;
            const harbour =
              T.MathUtils.smoothstep(m, 1700, 1850) * (1 - T.MathUtils.smoothstep(m, 2110, 2180));
            if (m >= 2380 && m < 2680) {
              camera.position.copy(frame(distance - 12).at(4, 6));
              camera.lookAt(frame(distance + 4).at(0, 1));
            } else {
              camera.position.copy(
                frame(distance - 27 - 75 * harbour).at(5 + 76 * harbour, 65 + 16 * harbour),
              );
              camera.lookAt(frame(distance + 11).at(0, 2 + 11 * harbour));
            }
          } else {
            const back = frame(distance - 59).point,
              front = frame(distance + 65).point;
            const direction = front.clone().sub(back).setY(0).normalize();
            camera.position
              .copy(f.point)
              .addScaledVector(direction, -80)
              .addScaledVector(
                new V(-direction.z, 0, direction.x),
                40 * Math.cos((distance / length) * Math.PI * 6),
              );
            camera.position.y += 79 + 15 * Math.cos((distance / length) * Math.PI * 4);
            camera.lookAt(f.point.clone().lerp(front, 0.46));
          }
        }
      }
    }
    lights(session ? session.stage : playing || distance >= 0 ? 6 : 5);
    camera.updateProjectionMatrix();
    spectators.update(time, camera);
    headlights(distance, session?.cars[0].x ?? lane, session?.cars[0].heading);
    traffic?.(session?.trafficTime ?? time, camera);
    sky(
      time,
      camera,
      session?.cars[0].speed ?? (view === "Kart" ? tourSpeed : 0),
      view === "Kart" ? distance : undefined,
    );
    camera.layers.enable(1);
    water?.capture(renderer, scene, camera, view === "Kart" ? distance : undefined);
    renderer.render(scene, camera);
    if (view === "Kart") blur?.draw(session?.cars[0].speed ?? tourSpeed);
    const lap = distance % length;
    progress(lap < 0 ? lap + length : lap, session?.cars);
    if (playing) request();
  }
  function request() {
    if (!raf) raf = requestAnimationFrame(draw);
  }
  const resize = new ResizeObserver(() => {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    resizeBuffer(w, h);
    request();
  });
  resize.observe(canvas);
  return {
    get fps() {
      return fps;
    },
    skip() {
      split?.skip();
      request();
    },
    couch(options: CouchOptions) {
      split?.dispose();
      split = splitRace(scene, options);
      resizeBuffer(Math.max(1, canvas.clientWidth), Math.max(1, canvas.clientHeight));
      wet?.hide();
      kart.root.visible = false;
      playing = false;
      last = 0;
      request();
    },
    drive(controls?: Controls) {
      session?.dispose();
      session = controls ? practice(scene, controls) : undefined;
      wet?.hide();
      kart.root.visible = !session;
      playing = !!session;
      view = "Kart";
      last = 0;
      request();
    },
    recover() {
      session?.recover();
      request();
    },
    update(mode: View, play: boolean, d?: number) {
      view = mode;
      playing = play;
      if (d !== undefined) distance = d;
      last = 0;
      request();
    },
    dispose() {
      resize.disconnect();
      cancelAnimationFrame(raf);
      session?.dispose();
      split?.dispose();
      spectators.dispose();
      scene.remove(kart.root);
      kart.root.remove(shadow);
      wet?.dispose();
      kart.dispose();
      shadow.geometry.dispose();
      shadow.material.dispose();
      const materials = new Set<T.Material>();
      scene.traverse((o) => {
        if (o instanceof T.Mesh || o instanceof T.Points || o instanceof T.LineSegments) {
          o.geometry.dispose();
          if (o instanceof T.InstancedMesh) o.dispose();
          for (const m of Array.isArray(o.material) ? o.material : [o.material]) materials.add(m);
        }
      });
      for (const m of materials) {
        if ("map" in m && m.map instanceof T.Texture) m.map.dispose();
        m.dispose();
      }
      scene.environment?.dispose();
      blur?.dispose();
      water?.dispose();
      sun.shadow.dispose();
      renderer.dispose();
    },
  };
}
