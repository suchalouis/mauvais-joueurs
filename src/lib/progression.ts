/**
 * Classement final d'une partie et points de progression.
 *
 * Le vainqueur gagne 100 × poids du jeu ; les suivants une part décroissante ;
 * tout le monde reçoit au moins 10 × poids (point de participation).
 */

export const WINNER_POINTS = 100;
export const PARTICIPATION_POINTS = 10;

export interface PlayerScore {
  playerId: string;
  score: number;
}

export interface RankedPlayer extends PlayerScore {
  rank: number;
  progressPoints: number;
}

export function progressPointsFor(rank: number, playerCount: number, weight: number): number {
  const share = playerCount > 1 ? (playerCount - rank) / (playerCount - 1) : 1;
  return weight * Math.max(PARTICIPATION_POINTS, Math.round(WINNER_POINTS * share));
}

/** Classe par score décroissant ; les égalités partagent le même rang (1, 1, 3…). */
export function rankPlayers(scores: PlayerScore[], weight: number): RankedPlayer[] {
  const sorted = [...scores].sort((a, b) => b.score - a.score);
  return sorted.map((p, i) => {
    const rank = i > 0 && sorted[i - 1].score === p.score ? 0 : i + 1;
    return { ...p, rank };
  }).reduce<RankedPlayer[]>((acc, p) => {
    const rank = p.rank === 0 ? acc[acc.length - 1].rank : p.rank;
    acc.push({ ...p, rank, progressPoints: progressPointsFor(rank, sorted.length, weight) });
    return acc;
  }, []);
}
