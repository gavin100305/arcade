import type { puddles } from "./puddles";
import * as T from "three";
import { circuit, frame, weather, length, halfWidthAt } from "./circuit";
import { basis, type Kit } from "./kit";

// Repeat every 20 metres. Use a separate seed so detailing the surface never
// moves the islands, palms or signs that share the course generator.
export function asphaltFinish(material: T.MeshStandardMaterial, headlights: T.Vector4, rainClock: T.IUniform<number>, water?: ReturnType<typeof puddles>) {
  const size = 512;
  let seed = 71;
  const height = new Float32Array(size * size);
  const normals = new Uint8Array(height.length * 4);
  const finish = new Uint8Array(height.length * 4);
  for (let i = 0; i < height.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    height[i] = seed / 4294967296;
  }
  const at = (x: number, y: number) => height[((y + size) % size) * size + (x + size) % size];
  for (let x = 0; x < size; x++) {
    const across = x / size;
    const tyres = Math.pow(Math.sin(across * Math.PI * 8), 6);
    const u = x / 32, a = Math.floor(u);
    const row = (j: number) => T.MathUtils.lerp(at(a,j),at(a+1,j),T.MathUtils.smoothstep(u-a,0,1));
    for (let y = 0; y < size; y++) {
      const i = y * size + x;
      const dx = (at(x - 1, y) - at(x + 1, y)) * .28;
      const dy = (at(x, y - 1) - at(x, y + 1)) * .28;
      normals[i * 4] = 128 + dx * 127;
      normals[i * 4 + 1] = 128 + dy * 127;
      normals[i * 4 + 2] = 255;
      normals[i * 4 + 3] = 255;
      // Smooth value noise packed into the spare red channel.
      if (weather === "rain") {
        const v = y / 64, b = Math.floor(v);
        finish[i * 4] = 255 * T.MathUtils.lerp(row(b%8),row((b+1)%8),T.MathUtils.smoothstep(v-b,0,1));
      }
      finish[i * 4 + 1] = 194 - tyres * 40 + height[i] * 38;
    }
  }
  const normal = new T.DataTexture(normals, size, size);
  const rough = new T.DataTexture(finish, size, size);
  for (const map of [normal, rough]) {
    map.wrapT = T.RepeatWrapping;
    map.generateMipmaps = true;
    map.minFilter = T.LinearMipmapLinearFilter;
    map.magFilter = T.LinearFilter;
    map.needsUpdate = true;
  }
  // A low sun catches the polished wheel paths in broad, broken bands.
  const wet = !!water && weather === "rain";
  const define = wet ? "#define WET_ROAD" : weather === "night" ? (water ? "#define MOONLIT\n#define CITY_GLASS" : "#define MOONLIT") : "";
  material.customProgramCacheKey = () => "asphalt" + define;
  if (wet) {
    material.roughness = .82;
    material.normalScale.setScalar(.45);
  }
  material.onBeforeCompile = shader => {
    if (water) {
      Object.assign(shader.uniforms, water.uniforms);
      shader.vertexShader = "varying vec3 roadPosition;\n" + shader.vertexShader.replace(
        "#include <project_vertex>", "#include <project_vertex>\n roadPosition = (modelMatrix*vec4(transformed,1.)).xyz;",
      );
      shader.fragmentShader = `varying vec3 roadPosition;
        uniform sampler2D reflection, rainField;
        uniform float mirrorStrength, rainRepeats;
        uniform mat4 mirrorProjection;
      ` + shader.fragmentShader.replace("#include <roughnessmap_fragment>", `
        #include <roughnessmap_fragment>
        float grain = texture2D(roughnessMap,vMapUv*.37).r;
        float depth = texture2D(rainField,vec2(vMapUv.x*.25,vMapUv.y*rainRepeats/course.y)).r;
        float water = smoothstep(.55,.76,depth+.07*(grain-.5));
        roughnessFactor = mix(roughnessFactor,.30,water);
      `);
    }
    shader.uniforms.rainClock = rainClock;
    shader.uniforms.lamps = { value: headlights };
    shader.uniforms.course = { value: new T.Vector2(length, Math.round(length / 20)) };
    shader.fragmentShader = define + "\nuniform float rainClock; uniform vec4 lamps; uniform vec2 course;\n" + shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `#if NUM_DIR_LIGHTS > 0
        vec3 eye = normalize(vViewPosition);
        float facing = max(0., dot(reflect(-eye,normal),directionalLights[0].direction));
        float gloss = pow(facing, 13.) * (1. - roughnessFactor);
        #if defined(WET_ROAD) || defined(MOONLIT)
          float along = vMapUv.y * course.x / course.y;
          float ahead = mod(along - lamps.x + course.x*.5, course.x) - course.x*.5;
          float across = (vMapUv.x-.5)*2.*lamps.w - lamps.y - ahead*lamps.z*.65;
          float width = 1.15 + max(0.,ahead)*.19;
          float beams = exp(-pow(abs(abs(across)-.87)/width,2.)) * smoothstep(1.4,5.,ahead)
                      * (1.-smoothstep(6.,31.,ahead)) * step(.1,lamps.w);
          float edge = min(vMapUv.x,1.-vMapUv.x);
          #ifdef CITY_GLASS
          float gap = abs(fract(along/32.+.5)-.5)*1.45;
          #else
          float gap = abs(fract(along/16.+.5)-.5);
          #endif
          float pools = exp(-edge*10.-gap*gap*19.);
          #ifdef WET_ROAD
            // Use broad, irregular patches in the aggregate instead of tiled waves.
            float grazing = pow(1.-clamp(abs(dot(eye,normal)),0.,1.),2.);
            // Small impact rings appear only in standing water near the camera.
            vec2 patchUV = vec2(vMapUv.x*24.,along*1.2);
            vec2 cell = floor(patchUV);
            vec2 seed = fract(cell*vec2(.1031,.1379));
            seed = fract((seed+dot(seed,seed.yx+33.33))*seed.yx);
            float age = fract(rainClock*1.7+seed.x);
            float r = length(fract(patchUV)-.25-.5*seed);
            float ring = 1.-smoothstep(.0,.033,abs(r-age*.22));
            ${circuit === "city" ? "if (along>2390. && along<2660.) ring=0.;" : ""}
            outgoingLight *= .69;
            outgoingLight += vec3(.14,.19,.25)*ring*(1.-age)*smoothstep(.28,.96,water)*step(.57,seed.y)*(1.-smoothstep(6.,23.,length(vViewPosition)));
            outgoingLight += vec3(.39,.54,.68)*grazing*(.14+.19*water) + vec3(.39,.48,.6)*gloss*.38;
            vec4 projected = mirrorProjection * vec4(roadPosition,1.);
            vec2 uv = .5+.5*projected.xy/max(.001,projected.w);
            vec2 ripple = (fract(patchUV)-.25-.5*seed)*ring*(1.-age);
            uv += .002*(grain-.5)+.025*ripple;
            vec2 border = min(uv,1.-uv);
            float fade = smoothstep(.0,.045,min(border.x,border.y))*(1.-smoothstep(13.,37.,length(vViewPosition)));
            vec3 reflected = texture2D(reflection,uv).rgb;
            outgoingLight = mix(outgoingLight,reflected,water*(.27+.55*grazing)*fade*mirrorStrength);
            outgoingLight += vec3(.12,.11,.085)*beams;
          #else
            outgoingLight += diffuseColor.rgb * (.08 + .24*(1.-smoothstep(.055,.085,edge)));
            outgoingLight += vec3(.12,.22,.49)*gloss + vec3(.31,.145,.048)*pools;
            #ifdef CITY_GLASS
              vec4 projected = mirrorProjection * vec4(roadPosition,1.);
              vec2 uv = .5+.5*projected.xy/max(.001,projected.w);
              vec2 border = min(uv,1.-uv);
              float fade = smoothstep(.0,.06,min(border.x,border.y))*(1.-smoothstep(17.,46.,length(vViewPosition)));
              vec2 scatter = texture2D(normalMap,vMapUv).rg-.5;
              vec3 glass = texture2D(reflection,uv+scatter*vec2(.025,.17)).rgb;
              float grazing = 1.-abs(dot(eye,normal));
              outgoingLight += glass*fade*mirrorStrength*(.035+.22*grazing*grazing);
              outgoingLight += vec3(.43,.25,.1)*pools;
            #endif
            outgoingLight += vec3(.32,.27,.16)*beams*(.48+diffuseColor.rgb);
          #endif
        #else
          outgoingLight += vec3(1.,.53,.24) * gloss * .66;
        #endif
      #endif
      #include <opaque_fragment>`,
    );
  };
  material.normalMap = normal;
  material.roughnessMap = rough;
  material.addEventListener("dispose", () => {
    normal.dispose();
    rough.dispose();
  });
}

export function featherShadow(shadow: T.Mesh<T.CircleGeometry, T.MeshBasicMaterial>) {
  // The contact patch stays dark all the way out to the tyres.
  shadow.material.onBeforeCompile = shader => {
    shader.vertexShader = "varying vec2 patchPoint;\n" + shader.vertexShader.replace(
      "#include <begin_vertex>", "#include <begin_vertex>\npatchPoint = position.xy;",
    );
    shader.fragmentShader = "varying vec2 patchPoint;\n" + shader.fragmentShader.replace(
      "#include <color_fragment>",
      "#include <color_fragment>\ndiffuseColor.a *= 1. - smoothstep(.42, 1., length(patchPoint));",
    );
  };
  shadow.material.opacity = .66;
  shadow.material.depthWrite = false;
  shadow.scale.multiplyScalar(1.34);
}

// Screen-space wedges use the current viewport, so each split-screen driver
// sees streaks only at their own speed. No frame history or extra render pass.
export function speedLines(scene: T.Scene) {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const vertices = [];
  for (let i = 0; i < 32; i++) {
    const side = i % 2 ? 1 : -1;
    const y = ((i * .618034) % 1) * 2.3 - 1.15;
    const seed = (i * .3817) % 1;
    vertices.push(side, y, seed, side * 1.26, y * 1.26 + .018, seed, side * 1.26, y * 1.26 - .018, seed);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  const uniforms = { clock: { value: 0 }, strength: { value: 0 } };
  const lines = new T.Mesh(geometry, new T.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, depthTest: false, side: T.DoubleSide,
    vertexShader: `
      uniform float clock, strength;
      varying float alpha;
      void main() {
        float age = fract(position.z + clock * (1.4 + position.z));
        vec2 p = position.xy * (.81 - .21 * strength + .39 * age);
        alpha = (abs(position.x) - 1.) * 2.1 * strength * sin(age * 3.14159);
        gl_Position = vec4(p, 0., 1.);
      }`,
    fragmentShader: `
      varying float alpha;
      void main() { gl_FragColor = vec4(1., .97, .82, alpha); }`,
  }));
  lines.frustumCulled = false;
  if (weather === "rain") lines.layers.set(1);
  lines.renderOrder = 1000;
  lines.material.forceSinglePass = true;
  scene.add(lines);
  return (time: number, speed: number) => {
    const intensity = T.MathUtils.smoothstep(speed, 22, 47);
    lines.visible = !reduced.matches && intensity > 0;
    uniforms.clock.value = reduced.matches ? 0 : time;
    uniforms.strength.value = intensity;
  };
}

// Each string uses a shallow arc with folded triangular pennants.
// Batch all the fabric together and reuse the course's instanced poles.
export function racePennants({ scene, beam, put }: Kit) {
  const points: number[] = [];
  const colors: number[] = [];
  const desert = circuit === "canyon";
  const palette = (desert ? [0xff4c1a, 0xffbc23, 0xfff1cb, 0x018b86, 0x253354]
    : [0xff443b, 0xffcf23, 0xfff8e1, 0x00c9bf, 0x2471ee]).map(c => new T.Color(c));
  const strings = desert ? [-12, 38, 85, 608, 670, 1120, 1500, 1880, 1930, 2300, 2650, 3000, 3350, 3700]
    : [-12, 38, 82, 294, 515, 565, 1165, 1215, 1597, 1640, 2240, 2595, 2645, 2950];
  for (const distance of strings) {
    const f = frame(distance);
    const span = halfWidthAt(distance) + 1.36;
    for (const side of [-1, 1]) {
      const top = f.at(side * span, 9.6);
      beam(f.at(side * span, 1.12), top, .16, 0x21315b);
      put("ball", 0xffbe1a, top, .44, .44, .44);
    }
    const cord = (x: number) => f.at(x, 7.68 + 1.7 * (x / span) ** 2);
    const count = 17;
    for (let i = 0; i < count; i++) {
      const x = span * (2 * i / count - 1);
      const step = 2 * span / count;
      beam(cord(x), cord(x + step), .06, 0x4b3854);
      const mid = cord(x + step * .5).addScaledVector(f.forward, .12);
      const tip = mid.clone().addScaledVector(f.up, -1.32).addScaledVector(f.forward, .35 + .28 * Math.sin(i * 4 + distance));
      const color = palette[i % palette.length];
      for (const side of [-1, 1]) {
        const tint = color.clone().multiplyScalar(side < 0 ? 1 : .78);
        for (const v of [cord(x + step * (.5 + side * .43)), mid, tip]) {
          points.push(v.x, v.y, v.z);
          colors.push(tint.r, tint.g, tint.b);
        }
      }
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  scene.add(new T.Mesh(geometry, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })));
}

// Keep drops in world space around each camera. The same time and wind
// drive every viewport, with depth testing against karts and terrain.
export function showers(scene: T.Scene, clock: T.IUniform<number>) {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const count = 11400;
  const centres = new Float32Array(count * 3);
  let seed = 583;
  for (let i = 0; i < centres.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    centres[i] = (seed / 4294967296) * 36;
  }
  // Camera-facing ribbons retain width on high-DPI screens. Both ends
  // wrap together, so a crossing never draws a streak across the volume.
  const plane = new T.PlaneGeometry();
  const geometry = new T.InstancedBufferGeometry();
  geometry.setIndex(plane.index);
  geometry.setAttribute("position", plane.attributes.position);
  geometry.setAttribute("uv", plane.attributes.uv);
  geometry.setAttribute("centre", new T.InstancedBufferAttribute(centres, 3));
  const drops = new T.Mesh(geometry, new T.ShaderMaterial({
    uniforms: { clock }, transparent: true, depthWrite: false, side: T.DoubleSide,
    vertexShader: `
      attribute vec3 centre;
      uniform float clock;
      varying vec2 drop;
      varying float alpha;
      void main() {
        float size = fract(centre.x * 3.21);
        vec3 wind = vec3(3.1 + 3.8*sin(clock*.87),-13.-11.*size,.9);
        vec3 travel = vec3(3.1*clock - 4.37*cos(clock*.87),wind.yz*clock);
        vec3 rel = mod(centre + travel - cameraPosition + 18.,36.)-18.;
        float d = length(rel);
        vec3 p = mat3(viewMatrix)*rel;
        vec3 motion = mat3(viewMatrix)*wind;
        vec2 across = normalize(vec2(-motion.y,motion.x)+vec2(.0001,0.));
        p += motion*position.y*(.013+.014*size);
        p.xy += across*position.x*(.016+.022*size+.001*d);
        alpha = (.48+.38*size)*smoothstep(1.1,4.,d)*(1.-smoothstep(10.,18.,d));
        drop = uv;
        gl_Position = projectionMatrix * vec4(p,1.);
      }`,
    fragmentShader: `varying float alpha;
      varying vec2 drop;
      void main() {
        float soft = 1.-smoothstep(.04,.5,abs(drop.x-.5));
        gl_FragColor = vec4(.79,.91,1.,alpha*soft*mix(.06,1.,drop.y));
      }`,
  }));
  drops.frustumCulled = false;
  drops.material.forceSinglePass = true;
  drops.layers.set(1);
  drops.renderOrder = 50;
  scene.add(drops);
  return (time: number, covered = false) => {
    drops.visible = !covered;
    const squall = .5 + .5*Math.sin(time*.37+.62*Math.sin(time*.71));
    geometry.instanceCount = reduced.matches ? count / 3 : Math.floor(count*(.69+.31*squall));
    clock.value = reduced.matches ? 0 : time;
  };
}

export function nightMarkers({scene}: Kit) {
  const count = Math.ceil(length / 16);
  const lamps = new T.InstancedMesh(new T.BoxGeometry(1,1,1), new T.MeshBasicMaterial(), count * 2);
  const color = new T.Color(circuit === "kitsune" ? 0xff9969 : circuit === "keys" ? 0x68fffc : 0xffbd36);
  const guide = new T.Color(0xfff8df);
  for (let i = 0; i < count; i++) {
    const d = i * length / count;
    const f = frame(d);
    for (const side of [-1,1]) {
      const index = i * 2 + (side + 1) / 2;
      lamps.setMatrixAt(index, new T.Matrix4().compose(
        f.at(side * (halfWidthAt(d) + 1.34), 1.24), basis(f), new T.Vector3(.32,.12,.84),
      ));
      lamps.setColorAt(index, i % 4 ? color : guide);
    }
  }
  scene.add(lamps);
}
