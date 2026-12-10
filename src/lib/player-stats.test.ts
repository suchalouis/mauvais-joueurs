import { describe, expect, it } from "vitest";
import { computePlayerStats, type MatchRow } from "./player-stats";

let n = 0;
const row = (day: number, rank: number, extra: Partial<MatchRow> = {}): MatchRow => ({
  matchId: `m${++n}`,
  gameSlug: "tarot",
  finishedAt: new Date(Date.UTC(2026, 9, day)),
  rank,
  points: rank === 1 ? 300 : 30,
  others: [],
  ...extra,
});
const opp = (id: string, rank: number) => ({ playerId: id, name: id.toUpperCase(), rank });

describe("computePlayerStats", () => {
  it("renvoie des zéros sans partie", () => {
    const s = computePlayerStats([]);
    expect(s).toMatchObject({ played: 0, won: 0, winRate: 0, points: 0, bestStreak: 0, currentStreak: 0, bestGame: null, nemesis: null, mostPlayedWith: null });
    expect(s.series).toEqual([]);
  });

  it("totaux, taux de victoire et courbe cumulée, quel que soit l'ordre d'entrée", () => {
    const s = computePlayerStats([row(3, 1), row(1, 2), row(2, 1)]);
    expect(s).toMatchObject({ played: 3, won: 2, winRate: 67, points: 630 });
    expect(s.series.map((p) => p.total)).toEqual([30, 330, 630]);
  });

  it("séries de victoires : meilleure et en cours", () => {
    const s = computePlayerStats([row(1, 1), row(2, 1), row(3, 1), row(4, 2), row(5, 1)]);
    expect(s.bestStreak).toBe(3);
    expect(s.currentStreak).toBe(1);
  });

  it("meilleur jeu : exige un minimum de parties", () => {
    const rows = [
      row(1, 1, { gameSlug: "skull-king" }), // 100 % mais sur une seule partie
      row(2, 1), row(3, 1), row(4, 2), // tarot 67 %
    ];
    const s = computePlayerStats(rows);
    expect(s.bestGame?.gameSlug).toBe("tarot");
    expect(s.byGame.find((g) => g.gameSlug === "skull-king")).toMatchObject({ played: 1, won: 1, winRate: 100 });
    expect(computePlayerStats([row(1, 1, { gameSlug: "skull-king" })]).bestGame).toBeNull();
  });

  it("statistiques par rôle au loup-garou, sans compter les parties sans rôle", () => {
    const w = (d: number, rank: number, role: string | null) => row(d, rank, { gameSlug: "loup-garou", role });
    const s = computePlayerStats([w(1, 1, "loup"), w(2, 2, "loup"), w(3, 1, "voyante"), w(4, 2, null), row(5, 1)]);
    expect(s.byRole).toEqual([
      { role: "loup", played: 2, won: 1, winRate: 50 },
      { role: "voyante", played: 1, won: 1, winRate: 100 },
    ]);
  });

  it("face-à-face : devant, derrière, égalité ignorée", () => {
    const s = computePlayerStats([
      row(1, 1, { others: [opp("a", 2), opp("b", 2)] }),
      row(2, 2, { others: [opp("a", 1), opp("b", 2)] }), // égalité avec b
      row(3, 1, { others: [opp("a", 2)] }),
    ]);
    expect(s.rivalries.find((v) => v.playerId === "a")).toMatchObject({ shared: 3, ahead: 2, behind: 1 });
    expect(s.rivalries.find((v) => v.playerId === "b")).toMatchObject({ shared: 2, ahead: 1, behind: 0 });
    expect(s.mostPlayedWith?.playerId).toBe("a");
  });

  it("souffre-douleur et bête noire : au moins 3 parties communes et un écart net", () => {
    const rows = [
      row(1, 1, { others: [opp("v", 2), opp("n", 1), opp("x", 2)] }),
      row(2, 1, { others: [opp("v", 2), opp("n", 1)] }),
      row(3, 2, { others: [opp("v", 3), opp("n", 1)] }),
    ];
    const s = computePlayerStats(rows);
    expect(s.favoriteVictim?.playerId).toBe("v");
    expect(s.nemesis?.playerId).toBe("n");
    // x n'a que 1 partie commune : jamais retenu.
    expect(s.favoriteVictim?.playerId).not.toBe("x");
  });

  it("pas de bête noire si personne ne me domine", () => {
    const rows = [1, 2, 3].map((d) => row(d, 1, { others: [opp("a", 2)] }));
    expect(computePlayerStats(rows).nemesis).toBeNull();
    const eq = [1, 2, 3].map((d) => row(d, 2, { others: [opp("a", 2)] }));
    const s = computePlayerStats(eq);
    expect(s.nemesis).toBeNull();
    expect(s.favoriteVictim).toBeNull();
  });
});
