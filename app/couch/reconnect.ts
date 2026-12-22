// Only the host runs this clock. Its waiting message travels in the same
// snapshot as the frozen simulation, so guests never resume independently.
export function reconnectCountdown() {
  let interrupted = false;
  let resumeAt = 0;
  return (reason: string, playing: boolean, now: number) => {
    if (!playing || reason) {
      interrupted = playing && !!reason;
      resumeAt = 0;
      return reason;
    }
    if (interrupted) {
      interrupted = false;
      resumeAt = now + 3000;
    }
    return now < resumeAt ? "Ready in " + Math.ceil((resumeAt - now) / 1000) : "";
  };
}
