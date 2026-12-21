import { PerspectiveCamera, Vector3 } from "three";
import { ballRadius } from "./court";
import { teams } from "./floor";

type Spot = { x: number; y: number };
export type Bounds = { left: number; top: number; right: number; bottom: number };
export function overlaps(a: Bounds, b: Bounds) {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

// Solve in display pixels, independently of the adaptive 3D resolution.
// Reserve both athletes' silhouettes and ball envelopes before placing labels.
export function labels(
  camera: PerspectiveCamera,
  width: number,
  height: number,
  feet: Vector3[],
  balls: Vector3[],
) {
  const project = (p: Vector3) => {
    const v = p.clone().project(camera);
    return { x: ((v.x + 1) * width) / 2, y: ((1 - v.y) * height) / 2 };
  };
  const area = (p: Spot, w: number, h: number) => ({
    left: p.x - w,
    top: p.y - h,
    right: p.x + w,
    bottom: p.y + h,
  });
  const size = Math.max(22, Math.min(35, width * 0.026, height * 0.045));
  const unit = (p: Vector3) => project(p.clone().add(new Vector3(1, 0, 0))).x - project(p).x;
  const space: Bounds[] = balls.map((p) =>
    area(project(p), unit(p) * ballRadius * 1.35 + 3, unit(p) * ballRadius * 1.35 + 3),
  );
  const bodies = feet.map((p) => {
    const head = project(p.clone().setY(2.42)),
      shoe = project(p),
      w = unit(p) * 0.82;
    return {
      left: Math.min(head.x, shoe.x) - w,
      top: head.y - 6,
      right: Math.max(head.x, shoe.x) + w,
      bottom: shoe.y + w * 0.64,
    };
  });
  space.push(...bodies, {
    left: width / 2 - size * 7,
    top: 0,
    right: width / 2 + size * 7,
    bottom: height * 0.035 + size * 2.2,
  });
  const tags = feet.map((p, i) => {
    const body = bodies[i],
      side = Math.sign(p.x),
      x = project(p.clone().setY(2)).x;
    const y = body.top + unit(p) * 0.57;
    const anchor = { x, y };
    const offset = size * 0.5 + 4;
    const choices = [
      { x, y: body.top - offset },
      { x: side < 0 ? body.left - offset : body.right + offset, y },
      { x, y: body.bottom + offset },
      { x: side < 0 ? body.right + offset : body.left - offset, y },
    ];
    for (const point of choices) {
      const bounds = area(point, size * 0.55, size * 0.49);
      if (
        bounds.left < 0 ||
        bounds.top < 0 ||
        bounds.right > width ||
        bounds.bottom > height ||
        space.some((b) => overlaps(b, bounds))
      )
        continue;
      space.push(bounds);
      return { point, bounds, anchor };
    }
    // Preserve the play when all directions are occupied.
    return null;
  });
  return { tags, size, bodies };
}

export function drawLabels(canvas: HTMLCanvasElement, layout: ReturnType<typeof labels>) {
  const width = canvas.clientWidth,
    height = canvas.clientHeight;
  const ratio = Math.min(window.devicePixelRatio, 2);
  if (canvas.width !== Math.floor(width * ratio) || canvas.height !== Math.floor(height * ratio)) {
    canvas.width = width * ratio;
    canvas.height = height * ratio;
  }
  const c = canvas.getContext("2d")!;
  c.setTransform(ratio, 0, 0, ratio, 0, 0);
  c.clearRect(0, 0, width, height);
  const { size, tags } = layout;
  tags.forEach((tag, i) => {
    if (!tag) return;
    const { point, anchor } = tag;
    const team = teams[i < 2 ? 0 : 1];
    c.save();
    c.translate(Math.round(point.x), Math.round(point.y));
    c.strokeStyle = team.color;
    c.lineWidth = 2;
    c.save();
    c.rotate(Math.atan2(anchor.y - point.y, anchor.x - point.x));
    c.fillStyle = team.color;
    c.beginPath();
    c.moveTo(0.34 * size, -0.19 * size);
    c.lineTo(0.65 * size, 0);
    c.lineTo(0.34 * size, 0.19 * size);
    c.fill();
    c.restore();
    c.fillStyle = "#201b1a";
    c.beginPath();
    c.roundRect(-size / 2, -size * 0.39, size, size * 0.78, i < 2 ? size * 0.39 : 4);
    c.fill();
    c.stroke();
    c.fillStyle = "#fff";
    c.textAlign = "center";
    c.font = "900 " + Math.round(size * 0.52) + "px Arial,sans-serif";
    c.fillText("P" + (i + 1), 0, size * 0.18);
    c.restore();
  });
}
