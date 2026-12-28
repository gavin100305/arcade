// Exercise the WebGL2 driver. Some TV engines expose the API but return
// a black framebuffer, or cannot link even a basic GLSL 3 program.
export function graphicsCheck(canvas: HTMLCanvasElement) {
  canvas.width = canvas.height = 4;
  const gl = canvas.getContext("webgl2", {antialias:false});
  if (!gl) return false;
  try {
    const program = gl.createProgram();
    if (!program || gl.getParameter(gl.MAX_TEXTURE_SIZE) < 4096) return false;
    function attach(type:number, source:string) {
      const shader = gl!.createShader(type);
      if (!shader) return false;
      gl!.shaderSource(shader, "#version 300 es\n"+source);
      gl!.compileShader(shader);
      if (!gl!.getShaderParameter(shader,gl!.COMPILE_STATUS)) return false;
      gl!.attachShader(program!,shader);
      gl!.deleteShader(shader);
      return true;
    }
    if (!attach(gl.VERTEX_SHADER, `void main(){
      vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
      gl_Position=vec4(p*2.0-1.0,0.0,1.0);
    }`) || !attach(gl.FRAGMENT_SHADER, `precision mediump float;
      out vec4 color;
      void main(){ color=vec4(1.0,0.75,0.0,1.0); }`)) return false;
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program,gl.LINK_STATUS)) return false;
    gl.useProgram(program);
    gl.drawArrays(gl.TRIANGLES,0,3);
    const pixel = new Uint8Array(4);
    gl.readPixels(1,1,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
    gl.deleteProgram(program);
    return gl.getError() === gl.NO_ERROR && pixel[0]>245 && Math.abs(pixel[1]-191)<8 && pixel[2]<8;
  } finally {
    gl.getExtension("WEBGL_lose_context")?.loseContext();
  }
}

export type Checks = ReturnType<typeof checkTV>;
export function checkTV() {
  let graphics = false, storage = false;
  try { graphics = graphicsCheck(document.createElement("canvas")); } catch { /* Driver refused context */ }
  try {
    sessionStorage.setItem("arcade.tv.check","1");
    storage = sessionStorage.getItem("arcade.tv.check")==="1";
    sessionStorage.removeItem("arcade.tv.check");
  } catch { /* Session-only play is still possible. */ }
  const browser = typeof structuredClone==="function" && typeof AbortSignal!=="undefined" &&
    typeof AbortSignal.timeout==="function" && typeof ResizeObserver==="function" &&
    typeof Object.hasOwn==="function" && typeof HTMLDialogElement!=="undefined" &&
    typeof HTMLDialogElement.prototype.showModal==="function" && typeof Array.prototype.findLast==="function";
  return {browser, graphics, storage, rtc:typeof RTCPeerConnection==="function",
    socket: typeof WebSocket==="function", ok:browser && graphics};
}
