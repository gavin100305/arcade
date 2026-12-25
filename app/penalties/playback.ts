import type { Shootout } from "./kick";

export type ScreenTurn = { id?: string; board: Shootout };

// A paused or slower display owns its playback clock. A newer poll may
// update open choices, but must never replace a resolved kick mid-shot.
export function enqueue(queue: ScreenTurn[], next: ScreenTurn) {
  const tail = queue[queue.length - 1];
  const same = tail.id === next.id;
  if (same && tail.board.turn === next.board.turn) return [...queue.slice(0, -1), next];
  const pending = tail.board.last ? [...queue] : queue.slice(0, -1);
  // Recover plays that were already advanced by the time a poll arrived.
  if (same && next.board.past) {
    const { turn, past, results } = next.board;
    const start = turn - past.length;
    for (let i = Math.max(start, tail.board.turn + Number(!!tail.board.last)); i < turn; i++) {
      pending.push({
        id: next.id,
        board: { turn: i, results: results.slice(0, i + 1), locked: [true, true], last: past[i - start] },
      });
    }
  }
  return [...pending, next];
}
