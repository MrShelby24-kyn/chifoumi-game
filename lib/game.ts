export const MOVES = ["Pierre", "Feuille", "Ciseaux"] as const;
export type Move = 0 | 1 | 2;
export type Outcome = "draw" | "win" | "lose";
/** Résultat vu par le joueur `a`. */
export const judge = (a: Move, b: Move): Outcome => (["draw", "win", "lose"] as const)[(a - b + 3) % 3];
export const randomMove = () => Math.floor(Math.random() * 3) as Move;
