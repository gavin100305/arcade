import * as T from "three";
import { frame } from "./circuit";
import { basis, paint } from "./kit";

import { colors, duration, type Power } from "./pickups";
import type { Vehicle } from "./physics";

// The centre stays clear so the shield doesn't obscure the driver. Hex cells
// brighten toward the silhouette and a wave travels up the shell on contact.
function shield() {
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { clock: { value: 0 }, charge: { value: 0 } },
    vertexShader: `
 varying vec3 viewNormal, eye, local;
 void main(){
   vec4 p=modelViewMatrix*vec4(position,1.);
   viewNormal=normalMatrix*normal;eye=-p.xyz;local=position;
   gl_Position=projectionMatrix*p;
 }`,
    fragmentShader: `
 uniform float clock,charge;
 varying vec3 viewNormal, eye, local;
 void main(){
   float edge=1.-abs(dot(normalize(viewNormal),normalize(eye)));
   vec2 p=vec2(atan(local.x,local.z)*3.82,local.y*4.6);
   vec2 tile=vec2(1.,1.73205);
   vec2 a=mod(p,tile)-tile*.5,b=mod(p+tile*.5,tile)-tile*.5;
   vec2 h=abs(dot(a,a)<dot(b,b)?a:b);
   float boundary=max(h.x,dot(h,vec2(.5,.866025)));
   float grid=smoothstep(.456,.495,boundary);
   float sweep=1.-smoothstep(0.,.18,abs(local.y+1.-mod(clock*1.25,2.6)));
   float rim=smoothstep(.56,.94,edge);
   float strength=pow(edge,1.8)+grid*(.14+.46*edge)+sweep*.21;
   vec3 c=mix(vec3(.015,.31,.95),vec3(.13,.93,1.),min(1.,strength));
   c=mix(c,vec3(.85,1.,1.),rim);
   gl_FragColor=vec4(c,charge*min(1.,.045+strength+rim));
   #include <colorspace_fragment>
 }`,
  });
  const mesh = new T.Mesh(new T.SphereGeometry(1, 56, 36), material);
  mesh.position.y = 1.22;
  return mesh;
}

// A pair of crossed flame sheets lets the exhaust read from the rear and side.
function exhaust() {
  const plume = paint(128, 384, (c) => {
    for (const [width, height, tint] of [
      [59, 382, "#ff5210"],
      [46, 310, "#ffae00"],
      [32, 240, "#ffef60"],
      [17, 158, "#fffef4"],
    ] as const) {
      c.fillStyle = tint;
      c.shadowColor = tint;
      c.shadowBlur = 12;
      c.beginPath();
      c.moveTo(64, 0);
      c.bezierCurveTo(64 - width * 1.6, 62, 64 - width * 0.55, height * 0.55, 64, height);
      c.bezierCurveTo(64 + width * 0.62, height * 0.6, 64 + width * 1.5, 61, 64, 0);
      c.fill();
    }
  });
  const mat = new T.MeshBasicMaterial({ map: plume, side: T.DoubleSide, transparent: true, depthWrite: false });
  const geometry = new T.PlaneGeometry(0.49, 2.54).translate(0, -1.27, 0).rotateX(Math.PI / 2);
  const jets = new T.Group();
  for (const side of [-1, 1]) {
    const nozzle = new T.Group();
    nozzle.position.set(0.47 * side, 0.45, -1.49);
    for (const turn of [0, 1.57]) {
      const sheet = new T.Mesh(geometry, mat);
      sheet.rotation.z = turn;
      nozzle.add(sheet);
    }
    jets.add(nozzle);
  }
  return jets;
}

// Stamp the tread on the road at fixed distances, independent of camera FPS.
function tyrePrints(scene: T.Scene) {
  const stamp = new T.Shape();
  stamp.moveTo(-0.28, 0);
  stamp.lineTo(0, 0.09);
  stamp.lineTo(0.28, 0);
  stamp.lineTo(0.28, 0.17);
  stamp.lineTo(0, 0.26);
  stamp.lineTo(-0.28, 0.17);
  stamp.closePath();
  const mesh = new T.InstancedMesh(
    new T.ShapeGeometry(stamp).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ color: colors.Grip, transparent: true, depthWrite: false }),
    28,
  );
  mesh.frustumCulled = false;
  mesh.count = 0;
  scene.add(mesh);
  const mark = new T.Object3D();
  const distances = new Float64Array(14).fill(-Infinity);
  let cursor = 0,
    last = -Infinity;
  return {
    sample(car: Vehicle) {
      if (car.power !== "Grip" || car.speed < 0) {
        if (last !== -Infinity) {
          mesh.count = 0;
          cursor = 0;
          last = -Infinity;
          distances.fill(-Infinity);
        }
        return;
      }
      if (car.spin - last < 0.37) return;
      last = car.spin;
      distances[cursor] = last;
      const f = frame(car.d - 1.16);
      for (let i = 0; i < 2; i++) {
        mark.position.copy(f.at(car.x - Math.sin(car.heading) * 1.16 + (i ? 1 : -1) * 1.28, 0.085));
        mark.quaternion.copy(basis(f));
        mark.rotateY(-car.heading);
        mark.updateMatrix();
        mesh.setMatrixAt(2 * cursor + i, mark.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
      mesh.count = Math.min(mesh.count + 2, 28);
      cursor = (cursor + 1) % 14;
    },
    draw(car: Vehicle, visible: boolean) {
      mesh.visible = visible && car.power === "Grip";
      if (!mesh.visible) return;
      const tint = new T.Color();
      for (let i = 0; i < mesh.count / 2; i++) {
        tint.setScalar(Math.max(0, 1 - (car.spin - distances[i]) / 5.4) ** 1.8);
        mesh.setColorAt(i * 2, tint);
        mesh.setColorAt(i * 2 + 1, tint);
      }
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.material.opacity = Math.min(0.85, car.remaining * 3, Math.max(0, car.speed * 0.09));
    },
    dispose() {
      scene.remove(mesh);
      mesh.geometry.dispose();
      mesh.material.dispose();
      mesh.dispose();
    },
  };
}

export function aura(root: T.Group, scene: T.Scene) {
  const group = new T.Group(),
    bubble = shield(),
    jets = exhaust();
  const tracks = new T.Group();
  const prints = tyrePrints(scene);
  const flare = paint(128, 128, (c) => {
    const light = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    light.addColorStop(0, "#fff");
    light.addColorStop(0.38, "#ffffff86");
    light.addColorStop(1, "#ffffff00");
    c.fillStyle = light;
    c.fillRect(0, 0, 128, 128);
  });
  const neon = new T.MeshBasicMaterial({
    map: flare,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
  });
  const lights = new T.Group();
  for (const side of [-1, 1]) {
    const light = new T.Mesh(new T.PlaneGeometry(1, 1), neon);
    light.rotation.x = -Math.PI / 2;
    light.position.set(side * 0.94, 0.04, -0.91);
    lights.add(light);
    for (const x of [0.87, 1.2]) {
      const band = new T.Mesh(
        new T.TorusGeometry(0.448, 0.028, 6, 40),
        new T.MeshBasicMaterial({ color: colors.Grip }),
      );
      band.rotation.y = Math.PI / 2;
      band.position.set(side * x, 0.45, -0.94);
      tracks.add(band);
    }
  }
  const pulse = new T.Mesh(
    new T.RingGeometry(0.95, 1, 64),
    new T.MeshBasicMaterial({ transparent: true, depthWrite: false }),
  );
  pulse.rotation.x = -Math.PI / 2;
  pulse.position.y = 0.08;
  const shards = new T.InstancedMesh(new T.OctahedronGeometry(1), new T.MeshBasicMaterial(), 26);
  shards.frustumCulled = false;
  const transform = new T.Object3D();
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  group.add(jets, tracks, lights, bubble, pulse, shards);
  root.add(group);
  let previous: Power | null = null,
    until = 0,
    burst = -1;
  return {
    sample: prints.sample,
    hide() { group.visible = false; },
    draw(car: Vehicle, time: number, visible: boolean) {
      prints.draw(car, visible);
      if (!visible) return;
      const { power, remaining } = car;
      const changed = power !== previous || remaining > until;
      if (changed && (power || previous === "Shield")) {
        burst = time;
        const tint = new T.Color(colors[power ?? "Shield"]);
        pulse.material.color.copy(tint);
        for (let i = 0; i < shards.count; i++) shards.setColorAt(i, i % 3 ? tint : new T.Color(0xffffff));
        shards.instanceColor!.needsUpdate = true;
      }
      previous = power;
      until = remaining;
      const age = (time - burst) / 0.49;
      pulse.visible = shards.visible = !reduced && age >= 0 && age < 1;
      if (pulse.visible) {
        pulse.scale.setScalar(1 + 2.7 * (1 - (1 - age) ** 3));
        pulse.material.opacity = 1 - age;
        for (let i = 0; i < shards.count; i++) {
          const a = i * 2.4,
            r = 1.04 + age * (1 + (i % 4) * 0.31);
          transform.position.set(
            r * Math.cos(a),
            0.4 + Math.sin(age * 2.1) * (1.2 + (i % 5) * 0.48),
            r * Math.sin(a) - age * 1.8,
          );
          transform.rotation.set(a + age * 5, age * 3, a);
          transform.scale.set(0.08, 0.21, 0.07).multiplyScalar(1 - age);
          transform.updateMatrix();
          shards.setMatrixAt(i, transform.matrix);
        }
        shards.instanceMatrix.needsUpdate = true;
      }
      jets.visible = power === "Boost";
      bubble.visible = power === "Shield";
      tracks.visible = power === "Grip";
      lights.visible = !!power;
      if (!power) return;
      const charge = Math.min(1, remaining * 3, (duration[power] - remaining) * 7 + 0.15);
      const clock = reduced ? 0 : time;
      neon.color.set(colors[power]);
      neon.opacity = charge * 0.85;
      lights.scale.x = jets.visible ? 0.58 : 1;
      lights.children.forEach((light) => {
        light.position.z = jets.visible ? -2.08 : -0.91;
        light.scale.set(1.85, jets.visible ? 3.8 : 3, 1);
      });
      if (jets.visible)
        jets.children.forEach(
          (jet, i) =>
            (jet.scale.z = charge * (0.94 + 0.13 * Math.sin(clock * 32 + 3 * i) + 0.07 * Math.cos(clock * 47))),
        );
      if (bubble.visible) {
        bubble.material.uniforms.clock.value = clock;
        bubble.material.uniforms.charge.value = charge;
        bubble.scale.set(1.89, 1.92, 2.3).multiplyScalar(0.87 + 0.13 * charge);
      }
    },
    dispose() {
      prints.dispose();
      root.remove(group);
      const materials = new Set<T.Material>();
      group.traverse((o) => {
        if (o instanceof T.Mesh) {
          o.geometry.dispose();
          materials.add(o.material);
        }
      });
      for (const m of materials) {
        if (m instanceof T.MeshBasicMaterial) m.map?.dispose();
        m.dispose();
      }
      shards.dispose();
    },
  };
}
