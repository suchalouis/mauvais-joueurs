/** Classement d'un groupe : fonction pure (la requête SQL vit dans matches.ts). */

export interface LeaderboardMember {
  playerId: string;
  displayName: string;
  isGuest: boolean;
}

export interface PlayerStats {
  playerId: string;
  played: number;
  won: number;
  points: number;
}

export interface LeaderboardEntry extends LeaderboardMember {
  played: number;
  won: number;
  points: number;
  /** Pourcentage de victoires arrondi (0 si aucune partie). */
  winRate: number;
  /** Les ex æquo (mêmes points et mêmes victoires) partagent le rang. */
  rank: number;
}

/**
 * Tous les membres figurent au classement, même sans partie (0 point).
 * Tri : points, puis victoires, puis nom.
 */
export function buildLeaderboard(members: LeaderboardMember[], stats: PlayerStats[]): LeaderboardEntry[] {
  const byPlayer = new Map(stats.map((s) => [s.playerId, s]));

  const rows = members
    .map((m) => {
      const s = byPlayer.get(m.playerId);
      const played = s?.played ?? 0;
      const won = s?.won ?? 0;
      return { ...m, played, won, points: s?.points ?? 0, winRate: played ? Math.round((won / played) * 100) : 0 };
    })
    .sort(
      (a, b) =>
        b.points - a.points || b.won - a.won || a.displayName.localeCompare(b.displayName, "fr", { sensitivity: "base" }),
    );

  let rank = 0;
  return rows.map((r, i) => {
    const prev = rows[i - 1];
    if (!prev || prev.points !== r.points || prev.won !== r.won) rank = i + 1;
    return { ...r, rank };
  });
}
