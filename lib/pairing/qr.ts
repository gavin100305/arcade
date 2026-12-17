import QRCode from "qrcode";
import { PNG } from "pngjs";

// Keep the four-module quiet zone and finder geometry intact. Only the
// small central badge relies on the symbol's high error correction.
export function arcadeQR(url: string) {
  const { modules } = QRCode.create(url, { errorCorrectionLevel: "H" });
  const unit = 8;
  const size = (modules.size + 8) * unit;
  const png = new PNG({ width: size, height: size });
  png.data.fill(255);
  const ink = 0x201c1b;
  function box(x: number, y: number, w: number, h: number, radius: number, color: number) {
    const left = Math.round((4+x)*unit), top = Math.round((4+y)*unit);
    const width = Math.round(w*unit), height = Math.round(h*unit), r = radius*unit;
    for (let j=0; j<height; j++) for (let i=0; i<width; i++) {
      const dx = Math.max(0, r - Math.min(i+.5,width-i-.5));
      const dy = Math.max(0, r - Math.min(j+.5,height-j-.5));
      if (dx*dx + dy*dy > r*r) continue;
      const p = ((top+j)*size+left+i)*4;
      png.data[p] = color >> 16;
      png.data[p+1] = (color >> 8) & 255;
      png.data[p+2] = color & 255;
    }
  }
  const n = modules.size;
  const corners = [[0,0],[n-7,0],[0,n-7]];
  for (let y=0; y<n; y++) for (let x=0; x<n; x++) {
    if (!modules.get(y,x) || corners.some(([a,b]) => x>=a && x<a+7 && y>=b && y<b+7)) continue;
    box(x,y,1,1,.25,ink);
  }
  for (const [x,y] of corners) {
    box(x,y,7,7,1.55,ink);
    box(x+1,y+1,5,5,.85,0xffffff);
    box(x+2,y+2,3,3,.6,0xab252a);
  }
  const c = n/2;
  box(c-6.5,c-5.5,13,11,3,0xffffff);
  box(c-6,c-1.5,12,3,.9,0xe23a39);
  box(c-5,c-4.25,10,8.5,2.75,0xffcd1d);
  box(c-4.25,c-2.75,8.5,5.5,1.5,ink);
  for (const x of [-2.25,1.1]) box(c+x,c-1.35,1.15,2.7,.4,0xffffff);
  return "data:image/png;base64," + PNG.sync.write(png).toString("base64");
}
