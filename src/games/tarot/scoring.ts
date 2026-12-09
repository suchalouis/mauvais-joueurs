/**
 * Calcul des points d'une donne de tarot (règles FFT), à 3, 4 ou 5 joueurs.
 * Fonctions pures, sans dépendance : testées dans scoring.test.ts.
 */

export type Contract = "petite" | "garde" | "garde_sans" | "garde_contre";
export type Poignee = "simple" | "double" | "triple";
export type Chelem = "announced_made" | "unannounced_made" | "announced_failed";
export type Side = "attack" | "defense";

export interface TarotRoundInput {
  /** Identifiants des joueurs de la table (3 à 5). */
  playerIds: string[];
  takerId: string;
  /** À 5 joueurs : le partenaire appelé (peut être le preneur s'il s'est appelé lui-même). */
  partnerId?: string;
  contract: Contract;
  /** Nombre de bouts dans les plis de l'attaque (0 à 3). */
  oudlers: 0 | 1 | 2 | 3;
  /** Points réalisés par l'attaque (0 à 91). */
  points: number;
  /** Camp ayant mené le Petit au dernier pli. */
  petitAuBout?: Side | null;
  /** Poignées annoncées (une par camp au maximum en pratique, on les additionne). */
  poignees?: Poignee[];
  chelem?: Chelem | null;
}

export const CONTRACT_MULTIPLIER: Record<Contract, number> = {
  petite: 1,
  garde: 2,
  garde_sans: 4,
  garde_contre: 6,
};

export const REQUIRED_POINTS: Record<0 | 1 | 2 | 3, number> = {
  0: 56,
  1: 51,
  2: 41,
  3: 36,
};

export const POIGNEE_BONUS: Record<Poignee, number> = {
  simple: 20,
  double: 30,
  triple: 40,
};

export const CHELEM_BONUS: Record<Chelem, number> = {
  announced_made: 400,
  unannounced_made: 200,
  announced_failed: -200,
};

export interface TarotRoundResult {
  /** L'attaque a-t-elle réussi son contrat ? */
  won: boolean;
  /** Écart entre les points réalisés et les points nécessaires (signé). */
  margin: number;
  /** Valeur de la donne pour UN défenseur, vue de l'attaque (positif = l'attaque gagne). */
  unit: number;
  /** Points par joueur. La somme vaut toujours 0. */
  scores: Record<string, number>;
}

export class TarotInputError extends Error {}

function validate(input: TarotRoundInput) {
  const { playerIds, takerId, partnerId, points, oudlers } = input;
  const n = playerIds.length;
  if (n < 3 || n > 5) throw new TarotInputError("Le tarot se joue à 3, 4 ou 5 joueurs.");
  if (new Set(playerIds).size !== n) throw new TarotInputError("Joueurs en double.");
  if (!playerIds.includes(takerId)) throw new TarotInputError("Le preneur doit être à la table.");
  if (n === 5) {
    if (!partnerId) throw new TarotInputError("À 5 joueurs, il faut indiquer le partenaire appelé.");
    if (!playerIds.includes(partnerId)) throw new TarotInputError("Le partenaire doit être à la table.");
  } else if (partnerId) {
    throw new TarotInputError("Pas de partenaire à 3 ou 4 joueurs.");
  }
  if (!Number.isInteger(points) || points < 0 || points > 91) {
    throw new TarotInputError("Les points de l'attaque doivent être un entier entre 0 et 91.");
  }
  if (![0, 1, 2, 3].includes(oudlers)) throw new TarotInputError("Nombre de bouts invalide.");
}

export function scoreTarotRound(input: TarotRoundInput): TarotRoundResult {
  validate(input);
  const { playerIds, takerId, partnerId, contract, oudlers, points } = input;
  const mult = CONTRACT_MULTIPLIER[contract];

  const margin = points - REQUIRED_POINTS[oudlers];
  // Contrat fait « de 0 » = gagné.
  const won = margin >= 0;
  const sign = won ? 1 : -1;

  let unit = sign * (25 + Math.abs(margin)) * mult;

  // Petit au bout : multiplié par le contrat, au bénéfice du camp qui l'a mené.
  if (input.petitAuBout === "attack") unit += 10 * mult;
  if (input.petitAuBout === "defense") unit -= 10 * mult;

  // Poignées : non multipliées, acquises au camp vainqueur de la donne.
  for (const p of input.poignees ?? []) unit += sign * POIGNEE_BONUS[p];

  // Chelem : non multiplié.
  if (input.chelem) unit += CHELEM_BONUS[input.chelem];

  const scores: Record<string, number> = {};
  const n = playerIds.length;

  if (n === 5) {
    const selfCalled = partnerId === takerId;
    for (const id of playerIds) {
      if (id === takerId) scores[id] = unit * (selfCalled ? 4 : 2);
      else if (id === partnerId) scores[id] = unit;
      else scores[id] = -unit;
    }
  } else {
    for (const id of playerIds) {
      scores[id] = id === takerId ? unit * (n - 1) : -unit;
    }
  }

  // Évite les « -0 » dans l'affichage.
  for (const id of playerIds) scores[id] = scores[id] + 0;

  return { won, margin, unit, scores };
}

/** Additionne les scores de plusieurs donnes. */
export function totalScores(rounds: Record<string, number>[]): Record<string, number> {
  const total: Record<string, number> = {};
  for (const r of rounds) {
    for (const [id, pts] of Object.entries(r)) total[id] = (total[id] ?? 0) + pts;
  }
  return total;
}
