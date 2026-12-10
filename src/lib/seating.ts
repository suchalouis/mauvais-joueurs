/**
 * Plan de table : fonctions pures. L'ordre d'une liste de joueurs est celui de la table, dans le sens
 * des aiguilles d'une montre. Le premier de la liste est le premier donneur.
 */

/** Sens de jeu autour de la table : le tarot se joue à l'envers des aiguilles d'une montre, le Skull King dans le sens. */
export type PlayDirection = "clockwise" | "counterclockwise";

const step = (d: PlayDirection) => (d === "clockwise" ? 1 : -1);
const mod = (n: number, m: number) => ((n % m) + m) % m;

/** Mélange équitable (Fisher-Yates) : pas de secret ici, `Math.random` suffit. */
export function shuffled<T>(items: readonly T[], rng: () => number = Math.random): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Échange la place `index` avec sa voisine ; sans effet aux extrémités de la liste. */
export function moveSeat<T>(order: readonly T[], index: number, delta: -1 | 1): T[] {
  const to = index + delta;
  if (index < 0 || index >= order.length || to < 0 || to >= order.length) return [...order];
  const a = [...order];
  [a[index], a[to]] = [a[to], a[index]];
  return a;
}

/** Place de la table (index dans `order`) du donneur de la donne `roundNumber` (1 = première). */
export function dealerSeat(seatCount: number, roundNumber: number, direction: PlayDirection): number {
  if (seatCount <= 0 || roundNumber < 1) throw new Error("Il faut au moins un joueur et un numéro de donne à partir de 1.");
  return mod((roundNumber - 1) * step(direction), seatCount);
}

export interface TableTurn<T> {
  dealer: T;
  /** Celui qui commence : le voisin du donneur dans le sens de jeu. */
  leader: T;
  dealerSeat: number;
  leaderSeat: number;
}

export function tableTurn<T>(order: readonly T[], roundNumber: number, direction: PlayDirection): TableTurn<T> {
  const d = dealerSeat(order.length, roundNumber, direction);
  const l = mod(d + step(direction), order.length);
  return { dealer: order[d], leader: order[l], dealerSeat: d, leaderSeat: l };
}

/**
 * Position (en % du carré qui contient la table) du joueur `index` sur `count` places réparties en cercle,
 * la première en haut, puis dans le sens des aiguilles d'une montre.
 */
export function seatPosition(index: number, count: number, radius = 38): { left: number; top: number } {
  const angle = -Math.PI / 2 + (2 * Math.PI * index) / count;
  const round = (n: number) => Math.round(n * 100) / 100;
  return { left: round(50 + radius * Math.cos(angle)), top: round(50 + radius * Math.sin(angle)) };
}
