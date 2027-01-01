const colours = ["#ff4e49", "#ffbc08", "#ffc734", "#fe644b", "#ffe455"];
const tau = Math.PI * 2;

// Draw the checks on a shared, travelling curve so the free edge ripples
// while the hoist stays attached to the pole.
export function flag(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, t: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  ctx.rotate(-.26 + .13 * Math.sin(3.3 * t));
  ctx.fillStyle = "#332720";
  ctx.fillRect(-.026, -1.4, .052, 1.4);
  ctx.fillStyle = "#ffb32a";
  ctx.beginPath();
  ctx.arc(0, -1.44, .047, 0, tau);
  ctx.fill();
  const ripple = (u: number) => -1.39 + u * .11 * Math.sin(u * 6 - t * 5);
  for (let i = 0; i < 24; i++) {
    const u = i / 24, v = (i + 1) / 24;
    ctx.save();
    ctx.transform(1, (ripple(v) - ripple(u)) * 24, 0, 1, u, ripple(u));
    for (let j = 0; j < 4; j++) {
      ctx.fillStyle = (Math.floor(i / 4) + j) % 2 ? "#272322" : "#fff8e8";
      ctx.fillRect(0, j / 6, .055, .174);
    }
    ctx.restore();
  }
  ctx.restore();
}

export function confetti(ctx: CanvasRenderingContext2D, width: number, horizon: number, time: number) {
  const count = Math.min(52, Math.ceil(width / 29));
  const unit = Math.min(13, Math.max(6, width / 120));
  for (let i = 0; i < count; i++) {
    const cycle = (i * .73205 + time * (.14 + .022 * (i % 5))) % 1;
    const x = (i * .61803 % 1) * width + Math.sin(i * 5 + time * 2) * unit * 2;
    ctx.save();
    ctx.translate(x, horizon * cycle * 1.16);
    ctx.rotate(i + time * (i % 2 ? 2 : -2.6));
    ctx.globalAlpha = Math.min(1, cycle * 6);
    ctx.fillStyle = colours[i % colours.length];
    ctx.fillRect(-unit / 2, 0, unit, unit * .47 * Math.cos(cycle * tau * 3 + i));
    ctx.restore();
  }
}
