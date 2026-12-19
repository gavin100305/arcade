import type { TrackId } from "../../lib/pairing/lobby";
import * as T from "three";

// Use race time for weather and light so every view sees the same sky.
export function atmosphere(
  scene: T.Scene,
  circuit: TrackId,
  sun: T.DirectionalLight,
  fill: T.HemisphereLight,
  fog: T.FogExp2,
) {
  const clock = { value: 0 },
    dusk = { value: 0 };
  const sky = new T.Mesh(
    new T.SphereGeometry(1900, 32, 20),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { clock, dusk },
      vertexShader:
        "varying vec3 ray; void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `varying vec3 ray;
    uniform float clock, dusk;
    void main(){
      vec3 n=normalize(ray);
      float h=pow(clamp(n.y*1.6,0.,1.),.65);
      float night=smoothstep(.56,1.,dusk);
      float warm=smoothstep(.0,.62,dusk);
      vec3 rim=mix(mix(vec3(.82,.95,1.),vec3(1.,.34,.16),warm),vec3(.25,.09,.32),night);
      vec3 zenith=mix(mix(vec3(.035,.40,.96),vec3(.10,.09,.40),warm),vec3(.009,.012,.085),night);
      vec3 col=mix(rim,zenith,h);
      float s=max(0.,dot(n,normalize(vec3(.94,.59-.58*dusk,-.32))));
      vec2 p=n.xz/max(.08,n.y+.1);
      p.x+=clock*.013;
      float clouds=sin(p.x*3.+sin(p.y*5.))+sin(4.*p.y+sin(p.x*2.))+sin(p.y*14.+p.x*6.)*.28;
      col=mix(col,mix(vec3(1.),rim,warm),smoothstep(.65,2.2,clouds)*.37*smoothstep(0.,.2,n.y));
      col+=vec3(1.,.68,.32)*(pow(s,35.)*.58+smoothstep(.9976,.9981,s)*1.6)*(1.-night);
      gl_FragColor=vec4(col,1.);
      #include <colorspace_fragment>
    }`,
    }),
  );
  scene.add(sky);
  const day = new T.Color(0xccecff),
    evening = new T.Color(0xffb098),
    night = new T.Color(0x685899);
  return (time: number, camera: T.Camera) => {
    sky.position.copy(camera.position);
    clock.value = time;
    dusk.value = circuit === "canyon" ? 0.32 + 0.16 * T.MathUtils.smoothstep(time, 10, 100) : circuit === "kitsune"
      ? 0.54 + 0.46 * T.MathUtils.smoothstep(time, 10, 110)
      : 0.6 * T.MathUtils.smoothstep(time, 24, 145);
    const d = dusk.value,
      blue = T.MathUtils.smoothstep(d, 0.56, 1);
    fog.color
      .copy(day)
      .lerp(evening, Math.min(1, d / 0.6))
      .lerp(night, blue);
    fog.density *= 1 + 0.14 * Math.sin(time * 0.07) ** 2;
    sun.color.setHex(0xffefcf).lerp(evening, d).lerp(day, blue);
    sun.intensity = 2.08 - 1.22 * d;
    fill.color.setHex(0xfffaff).lerp(night, d * 0.57);
  };
}
