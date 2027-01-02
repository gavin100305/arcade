import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { basis, paint, V } from "./kit";
import { frame, weather } from "./circuit";
import { lanes, trafficDistance } from "./traffic";
import { featherShadow } from "./race-finish";
import { halos } from "./city-light";

export function cityCars(scene: T.Scene) {
  const lit = weather !== "day";
  const glass = new T.MeshStandardMaterial({ color: 0x233855, roughness: 0.12, metalness: 0.35 });
  const rubber = new T.MeshStandardMaterial({ color: 0x131720 });
  const metal = new T.MeshStandardMaterial({ color: 0xbcc7d7, metalness: 0.5 });
  const front = new T.MeshBasicMaterial({ color: 0xfff9de });
  const rear = new T.MeshBasicMaterial({ color: 0xff2c13 });
  const wheel = new T.CylinderGeometry(0.45, 0.45, 0.34, 20);
  const rim = new T.CylinderGeometry(0.27, 0.27, 0.36, 12);
  const box = new RoundedBoxGeometry(1, 1, 1, 1, 0.12);
  const colors = [0xffb31e, 0x96afc9, 0xd12d37, 0xfaf5ec, 0x397c8b, 0x475571];
  const beam = new T.MeshBasicMaterial({
    map: paint(128, 256, (c) => {
      for (let y = 0; y < 256; y++) {
        const t = y / 256;
        const width = 9 + 55 * t;
        const g = c.createLinearGradient(64 - width, 0, 64 + width, 0);
        g.addColorStop(0, "#ffffff00");
        g.addColorStop(0.5, "#fff8df");
        g.addColorStop(1, "#ffffff00");
        c.globalAlpha = 0.6 * (1 - t) ** 2;
        c.fillStyle = g;
        c.fillRect(0, y, 128, 1);
      }
    }),
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    side: T.DoubleSide,
  });
  const cars = lanes.map((lane, i) => {
    const car = new T.Group();
    const paintwork = new T.MeshStandardMaterial({
      color: colors[i % colors.length],
      roughness: 0.23,
      metalness: 0.24,
    });
    const tall = i % 3 === 1;
    function part(mat: T.Material, x: number, y: number, z: number, w: number, h: number, l: number) {
      const m = new T.Mesh(box, mat);
      m.scale.set(w, h, l);
      m.position.set(x, y, z);
      car.add(m);
      return m;
    }
    part(rubber, 0, 0.43, 0, 2.3, 0.33, 5);
    part(paintwork, 0, 0.88, 0, 2.48, 0.89, 5.35);
    part(glass, 0, 1.54, -0.29, 2.16, tall ? 1.26 : 0.91, tall ? 3.8 : 3.06);
    part(paintwork, 0, tall ? 2.16 : 1.96, -0.3, 2.1, 0.15, tall ? 3.7 : 2.89);
    part(rubber, 0, 0.87, 2.67, 1.32, 0.49, 0.08);
    part(metal, 0, 0.69, 2.72, 0.64, 0.18, 0.04);
    part(metal, 0, 0.46, 2.61, 2.19, 0.08, 0.17);
    if (i % 6 === 0) part(front, 0, 2.15, -0.3, 0.79, 0.21, 0.34);
    for (const side of [-1, 1]) {
      part(front, side * 0.91, 1.06, 2.657, 0.52, 0.17, 0.08);
      part(rear, side * 0.88, 1.03, -2.65, 0.56, 0.22, 0.09);
      part(paintwork, side * 1.24, 1.45, 0.85, 0.34, 0.21, 0.25);
      part(rubber, side * 1.08, 1.59, -0.2, 0.06, 0.88, 0.13);
      for (const z of [-1.7, 1.7])
        for (const g of [wheel, rim]) {
          const m = new T.Mesh(g, g === wheel ? rubber : metal);
          m.rotation.z = Math.PI / 2;
          m.position.set(side * 1.12, 0.46, z);
          car.add(m);
        }
    }
    const shade = new T.Mesh(
      new T.CircleGeometry(1, 24),
      new T.MeshBasicMaterial({ color: 0x060910, transparent: true }),
    );
    shade.rotation.x = -Math.PI / 2;
    shade.position.y = 0.02;
    shade.scale.set(1.52, 3.1, 1);
    featherShadow(shade);
    car.add(shade);
    if (lit) {
      const glow = halos(scene, [new V(-0.91, 1.06, 2.75), new V(0.91, 1.06, 2.75)], 0xfff5d9, 4.4);
      car.add(glow);
      for (const side of [-1, 1]) {
        const cone = new T.Mesh(new T.PlaneGeometry(5.5, 10), beam);
        cone.position.set(side * 0.91, 0.56, 7.65);
        cone.rotation.x = -Math.PI / 2 - 0.1;
        car.add(cone);
      }
    }
    scene.add(car);
    return { car, lane };
  });
  return (seconds: number, camera: T.Camera) => {
    cars.forEach(({ car, lane }, i) => {
      const f = frame(trafficDistance(i, seconds));
      car.position.copy(f.at(lane, 0.025));
      car.visible = car.position.distanceToSquared(camera.position) < 280 ** 2 || camera.position.y > 65;
      car.quaternion.copy(basis(f));
    });
  };
}
