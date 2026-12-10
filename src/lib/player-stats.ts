/**
 * Statistiques personnelles : fonctions pures calculées à partir de l'historique des parties terminées.
 * Imports relatifs (les tests Vitest n'ont pas l'alias « @/ »).
 */

export interface MatchRow {
  matchId: string;
  gameSlug: string;
  finishedAt: Date;
  rank: number;
  points: number;
  /** Rôle tenu (loup-garou uniquement). */
  role?: string | null;
  /** Les autres participants de la partie. */
  others: { playerId: string; name: string; rank: number }[];
}

/** Nombre minimum de parties pour qu'un pourcentage ou un « meilleur » ait un sens. */
export const MIN_SAMPLE = 3;

export interface GameStat {
  gameSlug: string;
  played: number;
  won: number;
  /** En pourcentage entier. */
  winRate: number;
  points: number;
}

export interface RoleStat {
  role: string;
  played: number;
  won: number;
  winRate: number;
}

export interface Rivalry {
  playerId: string;
  name: string;
  /** Parties jouées ensemble. */
  shared: number;
  /** Parties où j'ai fini devant lui / derrière lui. */
  ahead: number;
  behind: number;
}

export interface SeriesPoint {
  at: Date;
  total: number;
}

export interface PlayerStats {
  played: number;
  won: number;
  winRate: number;
  points: number;
  bestStreak: number;
  currentStreak: number;
  series: SeriesPoint[];
  byGame: GameStat[];
  /** Jeu où le taux de victoire est le plus haut (au moins MIN_SAMPLE parties). */
  bestGame: GameStat | null;
  byRole: RoleStat[];
  rivalries: Rivalry[];
  /** Adversaire avec qui j'ai le plus joué. */
  mostPlayedWith: Rivalry | null;
  /** Celui que je bats le plus nettement / celui qui me bat le plus (au moins MIN_SAMPLE parties communes). */
  nemesis: Rivalry | null;
  favoriteVictim: Rivalry | null;
}

const pct = (won: number, played: number) => (played ? Math.round((100 * won) / played) : 0);

export function computePlayerStats(rows: readonly MatchRow[]): PlayerStats {
  const sorted = [...rows].sort((a, b) => a.finishedAt.getTime() - b.finishedAt.getTime());

  // Série de victoires.
  let best = 0;
  let run = 0;
  for (const r of sorted) {
    run = r.rank === 1 ? run + 1 : 0;
    best = Math.max(best, run);
  }

  // Courbe des points cumulés.
  let total = 0;
  const series = sorted.map((r) => ({ at: r.finishedAt, total: (total += r.points) }));

  // Par jeu.
  const games = new Map<string, GameStat>();
  for (const r of sorted) {
    const g = games.get(r.gameSlug) ?? { gameSlug: r.gameSlug, played: 0, won: 0, winRate: 0, points: 0 };
    g.played++;
    if (r.rank === 1) g.won++;
    g.points += r.points;
    games.set(r.gameSlug, g);
  }
  const byGame = [...games.values()].map((g) => ({ ...g, winRate: pct(g.won, g.played) })).sort((a, b) => b.points - a.points);
  const bestGame =
    [...byGame].filter((g) => g.played >= MIN_SAMPLE).sort((a, b) => b.winRate - a.winRate || b.played - a.played)[0] ?? null;

  // Par rôle au loup-garou.
  const roles = new Map<string, RoleStat>();
  for (const r of sorted) {
    if (!r.role) continue;
    const s = roles.get(r.role) ?? { role: r.role, played: 0, won: 0, winRate: 0 };
    s.played++;
    if (r.rank === 1) s.won++;
    roles.set(r.role, s);
  }
  const byRole = [...roles.values()].map((s) => ({ ...s, winRate: pct(s.won, s.played) })).sort((a, b) => b.played - a.played || a.role.localeCompare(b.role));

  // Face-à-face : « devant » = rang strictement meilleur dans la même partie.
  const rivals = new Map<string, Rivalry>();
  for (const r of sorted) {
    for (const o of r.others) {
      const v = rivals.get(o.playerId) ?? { playerId: o.playerId, name: o.name, shared: 0, ahead: 0, behind: 0 };
      v.shared++;
      v.name = o.name;
      if (r.rank < o.rank) v.ahead++;
      else if (r.rank > o.rank) v.behind++;
      rivals.set(o.playerId, v);
    }
  }
  const rivalries = [...rivals.values()].sort((a, b) => b.shared - a.shared || a.name.localeCompare(b.name));
  const enough = rivalries.filter((v) => v.shared >= MIN_SAMPLE);
  const gap = (v: Rivalry) => v.ahead - v.behind;
  const victim = [...enough].sort((a, b) => gap(b) - gap(a))[0];
  const nemesis = [...enough].sort((a, b) => gap(a) - gap(b))[0];

  const won = sorted.filter((r) => r.rank === 1).length;
  return {
    played: sorted.length,
    won,
    winRate: pct(won, sorted.length),
    points: total,
    bestStreak: best,
    currentStreak: run,
    series,
    byGame,
    bestGame,
    byRole,
    rivalries,
    mostPlayedWith: rivalries[0] ?? null,
    nemesis: nemesis && gap(nemesis) < 0 ? nemesis : null,
    favoriteVictim: victim && gap(victim) > 0 ? victim : null,
  };
}
