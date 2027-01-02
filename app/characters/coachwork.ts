import * as T from "three";

// Stations run from tail to nose. The centre can sweep out over a wheel.
type Station = [z: number, centre: number, halfWidth: number, floor: number, crown: number];

export function panel(stations: Station[], roundness = 0.58) {
  const segments = 24;
  const vertices: number[] = [], indices: number[] = [];
  const curve = (n: number) => Math.sign(n) * Math.abs(n) ** roundness;
  for (const [z, x, width, low, high] of stations) {
    const base = vertices.length / 3;
    for (let i = 0; i < segments; i++) {
      const a = i * Math.PI * 2 / segments;
      vertices.push(x + width * curve(Math.cos(a)), (low + high + (high - low) * curve(Math.sin(a))) / 2, z);
      if (!base) continue;
      const p = base + i, q = base + (i + 1) % segments;
      indices.push(p - segments, q - segments, p, p, q - segments, q);
    }
  }
  // Separate end faces keep the shoulder highlights crisp.
  for (const end of [0, stations.length - 1]) {
    const base = vertices.length / 3;
    vertices.push(...vertices.slice(end * segments * 3, (end + 1) * segments * 3));
    for (let i = 1; i < segments - 1; i++) {
      if (end) indices.push(base, base + i, base + i + 1);
      else indices.push(base, base + i + 1, base + i);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}
