import { describe, expect, it } from "vitest";
import { buildLeaderboard } from "./leaderboard";

const m = (playerId: string, displayName = playerId, isGuest = false) => ({ playerId, displayName, isGuest });

describe("buildLeaderboard", () => {
  it("trie par points décroissants", () => {
    const r = buildLeaderboard(
      [m("a"), m("b"), m("c")],
      [
        { playerId: "a", played: 2, won: 0, points: 60 },
        { playerId: "b", played: 2, won: 2, points: 600 },
        { playerId: "c", played: 1, won: 0, points: 150 },
      ],
    );
    expect(r.map((x) => [x.playerId, x.rank])).toEqual([["b", 1], ["c", 2], ["a", 3]]);
  });

  it("inclut les membres sans partie, en dernier", () => {
    const r = buildLeaderboard([m("a"), m("b")], [{ playerId: "b", played: 1, won: 1, points: 300 }]);
    expect(r.map((x) => x.playerId)).toEqual(["b", "a"]);
    expect(r[1]).toMatchObject({ played: 0, won: 0, points: 0, winRate: 0 });
  });

  it("départage à points égaux par les victoires", () => {
    const r = buildLeaderboard(
      [m("a"), m("b")],
      [
        { playerId: "a", played: 3, won: 0, points: 300 },
        { playerId: "b", played: 3, won: 1, points: 300 },
      ],
    );
    expect(r.map((x) => [x.playerId, x.rank])).toEqual([["b", 1], ["a", 2]]);
  });

  it("les ex æquo parfaits partagent le rang, puis tri par nom", () => {
    const r = buildLeaderboard([m("z", "Zoé"), m("a", "Alice"), m("c", "Chloé")], [
      { playerId: "z", played: 1, won: 1, points: 300 },
      { playerId: "a", played: 1, won: 1, points: 300 },
      { playerId: "c", played: 1, won: 0, points: 10 },
    ]);
    expect(r.map((x) => [x.displayName, x.rank])).toEqual([["Alice", 1], ["Zoé", 1], ["Chloé", 3]]);
  });

  it("calcule le pourcentage de victoires", () => {
    const r = buildLeaderboard([m("a")], [{ playerId: "a", played: 3, won: 1, points: 100 }]);
    expect(r[0].winRate).toBe(33);
  });

  it("garde le statut invité", () => {
    expect(buildLeaderboard([m("g", "Invité", true)], [])[0].isGuest).toBe(true);
  });
});
