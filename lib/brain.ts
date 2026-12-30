import type { Move } from "./game";

/** Devine le prochain coup à partir des seuls coups PASSÉS : d’abord d’après les 2 derniers, puis le dernier, puis la fréquence. */
export function predict(past: Move[]): Move | null {
  for (const order of [2, 1, 0]) {
    if (past.length <= order) continue;
    const tail = past.slice(past.length - order).join();
    const count = [0, 0, 0];
    for (let i = order; i < past.length; i++) if (past.slice(i - order, i).join() === tail) count[past[i]]++;
    const max = Math.max(...count);
    if (max >= 2) return count.indexOf(max) as Move;
  }
  return null;
}
/** Le coup qui bat `m`. */
export const counter = (m: Move) => ((m + 1) % 3) as Move;
