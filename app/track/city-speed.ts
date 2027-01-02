import * as T from "three";

// Sample only the current viewport. Keep the cockpit and the road's
// vanishing point sharp and stretch peripheral detail along the travel axis.
export function citySpeed(renderer: T.WebGLRenderer) {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const rect = new T.Vector4(),
    origin = new T.Vector2();
  const strength = { value: 0 };
  const frame = { value: new T.FramebufferTexture(1, 1) };
  const scene = new T.Scene();
  const eye = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms: { strength, frame },
      depthWrite: false,
      depthTest: false,
      vertexShader: `varying vec2 coord;
      void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader: `varying vec2 coord;
      uniform float strength;
      uniform sampler2D frame;
      void main(){
        vec2 ray=coord-vec2(.5,.59);
        float edge=smoothstep(.18,.54,length(ray*vec2(1.,.62)));
        vec3 col=vec3(0.);
        for(int i=0;i<6;i++)
          col+=texture2D(frame,coord-ray*float(i)*.008*edge*strength).rgb;
        gl_FragColor=vec4(col/6.,1.);
      }`,
    }),
  );
  scene.add(quad);
  return {
    draw(speed = 0) {
      if (reduced.matches || speed < 19) return;
      renderer.getCurrentViewport(rect);
      if (rect.z !== frame.value.image.width || rect.w !== frame.value.image.height) {
        frame.value.dispose();
        frame.value = new T.FramebufferTexture(rect.z, rect.w);
        frame.value.magFilter = frame.value.minFilter = T.LinearFilter;
      }
      strength.value = T.MathUtils.smoothstep(speed, 19, 51);
      renderer.copyFramebufferToTexture(frame.value, origin.set(rect.x, rect.y));
      const clear = renderer.autoClear;
      renderer.autoClear = false;
      renderer.render(scene, eye);
      renderer.autoClear = clear;
    },
    dispose() {
      frame.value.dispose();
      quad.geometry.dispose();
      quad.material.dispose();
    },
  };
}
