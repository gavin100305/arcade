import type { TrackId } from "../../lib/pairing/lobby";
import * as T from "three";
import { weather } from "./circuit";

// Use race time for weather and light so every view sees the same sky.
export function atmosphere(
  scene: T.Scene,
  circuit: TrackId,
  sun: T.DirectionalLight,
  fill: T.HemisphereLight,
  fog: T.FogExp2,
) {
  const rain = weather === "rain";
  const nightRace = weather === "night";
  const clock = { value: 0 },
    dusk = { value: 0 };
  const sky = new T.Mesh(
    new T.SphereGeometry(1900, 32, 20),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { clock, dusk },
      defines: rain ? { SHOWERS: 1 } : nightRace ? { MOON: 1 } : circuit === "keys" ? { SUNBURST: 1 } : circuit === "kitsune" ? { PASS: 1 } : circuit === "city" ? { CITY: 1 } : { DESERT: 1 },
      vertexShader:
        "varying vec3 ray; void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `varying vec3 ray;
    uniform float clock, dusk;
    float hash(vec2 p) {
      vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
      q+=dot(q,q.yzx+33.33);
      return fract((q.x+q.y)*q.z);
    }
    float noise2d(vec2 p) {
      vec2 i=floor(p),u=fract(p);
      u=u*u*(3.-2.*u);
      return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),
                 mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),u.x),u.y);
    }
    void main(){
      vec3 n=normalize(ray);
      #ifdef SHOWERS
        vec2 cloud = n.xz / max(.12,n.y+.22);
        cloud.x += clock*.035;
        float storm=noise2d(cloud*2.)*.56+noise2d(cloud*4.7)*.29+noise2d(cloud*11.)*.15;
        vec3 col=mix(vec3(.5,.68,.81), vec3(.045,.079,.16),smoothstep(-.09,.57,n.y+.34*(storm-.5)));
      #elif defined(MOON)
        vec3 col=mix(vec3(.062,.099,.175),vec3(.002,.006,.025),smoothstep(.0,.42,n.y));
        vec2 cell=vec2(atan(n.x,n.z),asin(clamp(n.y,-1.,1.)))*78.;
        float star=hash(floor(cell));
        col+=vec3(.73,.87,1.)*smoothstep(.91,1.,star)*(1.-smoothstep(.01,.113,length(fract(cell)-.5)))*smoothstep(.08,.4,n.y);
        float moon=max(0.,dot(n,normalize(vec3(.94,.24,-.32))));
        col+=vec3(.11,.21,.35)*pow(moon,33.);
        vec2 cloud=n.xz/max(.1,n.y+.17)+vec2(clock*.009,0.);
        float veil=smoothstep(.36,.79,.7*noise2d(cloud*2.)+.3*noise2d(cloud*6.));
        col=mix(col,vec3(.92,.98,1.),smoothstep(.9991,.99925,moon));
        col=mix(col,vec3(.072,.09,.13)+.16*pow(moon,21.),veil*.72);
      #else
      float h=pow(clamp(n.y*1.6,0.,1.),.65);
      float night=smoothstep(.56,1.,dusk);
      float warm=smoothstep(.0,.62,dusk);
      vec3 rim=mix(mix(vec3(.82,.95,1.),vec3(1.,.34,.16),warm),vec3(.25,.09,.32),night);
      vec3 zenith=mix(mix(vec3(.035,.40,.96),vec3(.10,.09,.40),warm),vec3(.009,.012,.085),night);
      #ifdef CITY
        rim=vec3(.65,.79,.94); zenith=vec3(.045,.26,.64);
      #elif defined(PASS)
        rim=vec3(1.,.56,.61);
        zenith=vec3(.15,.31,.84);
      #elif defined(DESERT)
        rim=vec3(1.,.48,.15);
        zenith=vec3(.018,.38,.68);
      #endif
      #ifdef SUNBURST
        rim=mix(vec3(1.,.52,.22),vec3(1.,.17,.10),warm);
        zenith=mix(vec3(.016,.39,.93),vec3(.11,.035,.39),warm);
        vec3 middle=mix(vec3(.30,.77,.96),vec3(.82,.26,.51),warm);
        vec3 col=mix(rim,middle,smoothstep(.015,.30,n.y));
        col=mix(col,zenith,smoothstep(.22,.65,n.y));
        vec3 sunDir=normalize(vec3(.94,.29-.32*dusk,-.32));
        float s=max(0.,dot(n,sunDir));
      #else
      vec3 col=mix(rim,zenith,h);
      float s=max(0.,dot(n,normalize(vec3(.94,.59-.58*dusk,-.32))));
      #endif
      vec2 p=n.xz/max(.08,n.y+.1);
      p.x+=clock*.013;
      float clouds=sin(p.x*3.+sin(p.y*5.))+sin(4.*p.y+sin(p.x*2.))+sin(p.y*14.+p.x*6.)*.28;
      col=mix(col,mix(vec3(1.),rim,warm),smoothstep(.65,2.2,clouds)*.37*smoothstep(0.,.2,n.y));
      #ifdef SUNBURST
        vec3 tangent=normalize(cross(sunDir,vec3(0.,1.,0.)));
        float angle=atan(dot(n,tangent),dot(n,cross(tangent,sunDir)));
        float rays=smoothstep(.12,.35,sin(angle*16.+.7*sin(angle*5.)));
        col+=vec3(1.,.57,.14)*(.13+rays*.25)*pow(s,4.);
        col+=vec3(1.,.44,.065)*pow(s,28.)*.89;
        col=mix(col,vec3(1.,.98,.72),smoothstep(.9936,.9941,s));
      #else
        col+=vec3(1.,.68,.32)*(pow(s,35.)*.58+smoothstep(.9976,.9981,s)*1.6)*(1.-night);
      #endif
      #endif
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
      ? 0.27 + 0.13 * T.MathUtils.smoothstep(time, 10, 110)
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
    if (nightRace) {
      fog.color.setHex(circuit === "city" ? 0x324875 : 0x354968);
      if (circuit === "city") fog.density *= 1.72;
      fill.color.setHex(0xb7c8ff);
      fill.groundColor.setHex(0x807d99);
      fill.intensity = circuit === "city" ? 1.18 : .91;
      sun.color.setHex(0x9ecbff);
      sun.intensity = .76;
    } else if (rain) {
      const squall = .5 + .5*Math.sin(time*.37+.62*Math.sin(time*.71));
      fog.color.setHex(0x8ba5bc);
      fog.density *= 2.2 + 1.85*squall;
      fill.color.setHex(0xcde6ff);
      fill.groundColor.setHex(0x92a1b3);
      fill.intensity = 1.66 - .31*squall;
      sun.color.setHex(0xd8f4ff);
      sun.intensity = 1.06 - .45*squall;
    } else if (circuit === "city") {
      fog.color.setHex(0xc0d5e4);
      sun.color.setHex(0xffe6c6);
      sun.intensity=2.65;
      fill.intensity=1.85;
      fill.color.setHex(0xcde4ff);
      fill.groundColor.setHex(0xc6b9ac);
    } else if (circuit === "keys") {
      fog.color.setHex(0xffd6a4).lerp(evening, d);
      fill.intensity = 1.94;
      fill.groundColor.setHex(0xc6bded);
      fill.color.setHex(0xd9ecff).lerp(night, d * .48);
      sun.color.setHex(0xffd28e).lerp(evening, d);
      sun.intensity = 2.7 - d * 1.25;
    } else {
      const pass = circuit === "kitsune";
      fog.color.setHex(pass ? 0xffbfdb : 0xffbe84);
      fill.color.setHex(pass ? 0xffe3fa : 0xffe9d0);
      fill.groundColor.setHex(pass ? 0xb7abed : 0xffaa86);
      sun.color.setHex(pass ? 0xffdfb0 : 0xffcf88);
      sun.intensity = 2.4;
    }
  };
}
