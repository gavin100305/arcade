import { suspension } from "./suspension";
import { onSpeedLane } from "./speed-lanes";
import type { teams } from "../profile/guest";
import { launch } from "./start";
import { aura } from "./kart-power";
import { pickupView } from "./pickup-view";
import { spawn, collect, type Power } from "./pickups";
import { playUiSound } from "../ui-sound";
import { wetKart } from "./wet-kart";
import { effects } from "./effects";
import * as T from "three";
import type { Celebration } from "../characters/celebrations";
import { buildRobot } from "../characters/robot";
import { defaults, pose } from "../characters/pose";
import { featherShadow } from "./race-finish";
import { frame, length } from "./circuit";
import { basis, V } from "./kit";
import { grid, recover, step, tick, type Vehicle, type Input, type Impact } from "./physics";

export type Telemetry = {
  stage: number;
  power: Power | null;
  seconds: number;
  kmh: number;
  lap: number;
  drift: boolean;
  position: number;
  reverse: boolean;
};
export type Controls = { input: Input; report: (data: Telemetry) => void; impact: (hit: Impact) => void };

export function driver(scene: T.Scene, id: (typeof teams.Racing)[number]) {
  const robot = buildRobot(id),
    settings = defaults(id);
  settings.motion = "Idle";
  settings.face = "Focused";
  robot.root.scale.setScalar(1.23);
  const shadow = new T.Mesh(
    new T.CircleGeometry(1, 24),
    new T.MeshBasicMaterial({ color: 0x101423, transparent: true, opacity: 0.48 }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.set(1.25, 1.74, 1);
  shadow.position.y = 0.035;
  featherShadow(shadow);
  robot.root.add(shadow);
  const lean = suspension(id);
  const wet = wetKart(scene, robot.root);
  const glow = aura(robot.root, scene);
  scene.add(robot.root);
  return {
    sample: glow.sample,
    celebrate(position: T.Vector3, facing: T.Quaternion, motion: Celebration, time: number) {
      robot.root.visible = true;
      robot.root.position.copy(position);
      robot.root.quaternion.copy(facing);
      glow.hide();
      shadow.scale.set(0.64, 0.46, 1);
      settings.face = "Happy";
      settings.motion = motion;
      pose(robot, settings, time);
    },
    visible(value: boolean) {
      robot.root.visible = value;
    },
    draw(car: Vehicle, time: number, visible: boolean, winner = false) {
      if (winner) {
        settings.motion = "Wave";
        settings.face = "Happy";
      }
      robot.root.visible = visible;
      glow.draw(car, time, visible);
      if (!visible) return wet?.hide();
      const f = frame(car.d);
      robot.root.position.copy(f.at(car.x, 0.055));
      robot.root.quaternion.copy(basis(f));
      robot.root.rotateY(Math.PI - car.heading);
      wet?.draw(time, car.d, car.x, car.speed, car.slide, car.heading);
      settings.steering = -car.steer;
      pose(robot, settings, time);
      const kart = robot.kart!;
      const { roll, pitch } = lean(time, car);
      kart.chassis.rotation.z = roll;
      kart.chassis.rotation.x = pitch;
      kart.chassis.position.y += Math.min(0.048, Math.abs(roll) * 0.4 + Math.abs(pitch) * 0.3);
      robot.head.rotation.z -= roll * 0.65;
      robot.head.rotation.x -= pitch * 0.55;
      kart.brake.color.setHex(car.acceleration < -5 ? 0xff6744 : 0xe21d29);
      for (const axle of kart.axles) axle.spin.rotation.x = car.spin / (1.23 * axle.radius);
    },
    dispose() {
      scene.remove(robot.root);
      robot.root.remove(shadow);
      shadow.geometry.dispose();
      shadow.material.dispose();
      wet?.dispose();
      glow.dispose();
      robot.dispose();
    },
  };
}

export function practice(scene: T.Scene, controls: Controls) {
  const cars = grid(),
    player = cars[0];
  const drivers = (["bolt", "inferno", "ghost", "carbon"] as const).map((id) => driver(scene, id));
  let carry = 0,
    boostZoom = 0,
    offset = player.x,
    cooldown = 0;
  let trafficTime = 0;
  const start = launch();
  const cinematic = !matchMedia("(prefers-reduced-motion: reduce)").matches;
  const look = new V();
  const fx = effects(scene);
  const items = spawn(),
    markers = pickupView(scene, items);
  return {
    cars,
    get trafficTime() { return trafficTime; },
    get stage() {
      return start.stage;
    },
    recover() {
      if (start.stage < 6) return;
      recover(cars);
      offset = player.x;
    },
    draw(dt: number, time: number, camera: T.PerspectiveCamera) {
      const input = controls.input;
      carry += start.advance(dt, input.gas);
      while (carry >= step) {
        trafficTime += step;
        const hit = tick(cars, input, undefined, trafficTime);
        const previous = player.remaining,
          oldPower = player.power;
        collect(items, cars, step);
        for (let i = 0; i < cars.length; i++) drivers[i].sample(cars[i]);
        if (player.remaining > previous || player.power !== oldPower) playUiSound("confirm");
        if (hit && hit.strength > 2.1 && cooldown <= 0) {
          fx.hit(hit, player.speed);
          controls.impact(hit);
          cooldown = 0.38;
        }
        cooldown -= step;
        carry -= step;
      }
      markers.draw(player.d, time);
      const speed = Math.abs(player.speed);
      cars.forEach((car, i) => {
        const delta = car.d - player.d;
        const gap = delta - Math.round(delta / length) * length;
        drivers[i].draw(car, time, i === 0 || (gap > -3.8 && gap < 240));
      });
      offset += (player.x - offset) * (1 - Math.exp(-dt * 10));
      const pullback = cinematic ? 1 - T.MathUtils.smoothstep(speed, 0, 14) : 0;
      const follow = frame(player.d - 8.5 - speed * 0.025 - 2.3 * pullback);
      camera.position.copy(follow.at(offset + pullback * 1.05, 4.1 + speed * 0.012 + pullback * 1.15));
      look.copy(frame(player.d + 8 + speed * 0.09).at(player.x * 0.79 + player.slide * 0.12, 1.32));
      camera.lookAt(look);
      boostZoom += (((player.power === "Boost" || (onSpeedLane(player.d, player.x) && player.acceleration > 0)) && cinematic ? 5 : 0) - boostZoom) * (1 - Math.exp(-dt * 6));
      camera.fov += speed * 0.23 + boostZoom;
      fx.draw(dt, player, camera);
      controls.report({
        stage: start.stage,
        power: player.power,
        seconds: Math.ceil(player.remaining * 10) / 10,
        kmh: Math.round(speed * 3.6),
        lap: 1 + Math.max(0, Math.floor(player.d / length)),
        position: 1 + cars.slice(1).filter((c) => c.d > player.d).length,
        drift: player.drift > 0.4 && Math.abs(player.steer) > 0.15,
        reverse: player.speed < -0.1,
      });
      return player.d;
    },
    dispose() {
      markers.dispose();
      fx.dispose();
      drivers.forEach((d) => d.dispose());
    },
  };
}
