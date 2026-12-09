/**
 * Calcul des points d'une manche de Skull King (suivi des scores uniquement).
 * Fonctions pures, sans dépendance : testées dans scoring.test.ts.
 *
 * À la manche N, chaque joueur reçoit N cartes et parie sur le nombre de plis qu'il va gagner.
 *  - pari ≥ 1 réussi : +20 par pli parié ; raté : −10 par pli d'écart
 *  - pari 0 réussi : +10 × N ; raté : −10 × N
 *  - les points de bonus (14, pirates, sirènes…) ne comptent que si le pari est réussi
 */

export const SK_ROUNDS = 10;
export const MAX_BONUS = 500;

export interface SkullKingEntry {
  playerId: string;
  bid: number;
  won: number;
  /** Points de bonus saisis tels quels (multiples de 10 en pratique). */
  bonus: number;
}

export interface SkullKingRoundInput {
  entries: SkullKingEntry[];
}

export interface SkullKingRoundResult {
  scores: Record<string, number>;
  /** Plis réellement attribués ; peut être inférieur à N (plis annulés par certaines extensions). */
  tricksWon: number;
}

export class SkullKingInputError extends Error {}

/** Points d'un joueur pour la manche `roundNumber`. */
export function scoreEntry(roundNumber: number, { bid, won, bonus }: Omit<SkullKingEntry, "playerId">): number {
  const exact = bid === won;
  const base =
    bid === 0
      ? (exact ? 10 : -10) * roundNumber
      : exact
        ? 20 * bid
        : -10 * Math.abs(bid - won);
  return base + (exact ? bonus : 0);
}

const isCount = (n: unknown, max: number): n is number => Number.isInteger(n) && (n as number) >= 0 && (n as number) <= max;

export function scoreSkullKingRound(
  roundNumber: number,
  input: SkullKingRoundInput,
  playerIds: string[],
): SkullKingRoundResult {
  if (!Number.isInteger(roundNumber) || roundNumber < 1 || roundNumber > SK_ROUNDS) {
    throw new SkullKingInputError(`Le Skull King se joue en ${SK_ROUNDS} manches.`);
  }
  if (playerIds.length < 2 || playerIds.length > 8) {
    throw new SkullKingInputError("Le Skull King se joue de 2 à 8 joueurs.");
  }

  const ids = input.entries.map((e) => e.playerId);
  if (new Set(ids).size !== ids.length || ids.length !== playerIds.length || !playerIds.every((id) => ids.includes(id))) {
    throw new SkullKingInputError("Il faut une saisie pour chaque joueur de la partie.");
  }

  let tricksWon = 0;
  const scores: Record<string, number> = {};
  for (const e of input.entries) {
    if (!isCount(e.bid, roundNumber)) throw new SkullKingInputError(`Un pari doit être compris entre 0 et ${roundNumber}.`);
    if (!isCount(e.won, roundNumber)) throw new SkullKingInputError(`Un nombre de plis doit être compris entre 0 et ${roundNumber}.`);
    if (!isCount(e.bonus, MAX_BONUS)) throw new SkullKingInputError(`Le bonus doit être un entier entre 0 et ${MAX_BONUS}.`);
    tricksWon += e.won;
    scores[e.playerId] = scoreEntry(roundNumber, e);
  }
  if (tricksWon > roundNumber) {
    throw new SkullKingInputError(`Il n'y a que ${roundNumber} pli${roundNumber > 1 ? "s" : ""} à la manche ${roundNumber} (total saisi : ${tricksWon}).`);
  }
  return { scores, tricksWon };
}
