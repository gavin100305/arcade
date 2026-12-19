export const duration = 19;
export const filmLength = 2 * duration + 3;
export const runwayStart = 31;
// Preserve the original stair and signature pose beats after the longer walk.
export const walkBeat = (t: number) => (t < 13.1 ? (t * 6.1) / 13.1 : t - 7);
