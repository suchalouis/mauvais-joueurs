import { describe, expect, it } from "vitest";
import { progressPointsFor, rankPlayers } from "./progression";

describe("progressPointsFor", () => {
  it("le vainqueur prend 100 × poids, le dernier 10 × poids", () => {
    expect(progressPointsFor(1, 4, 3)).toBe(300);
    expect(progressPointsFor(4, 4, 3)).toBe(30);
  });
  it("part décroissante entre les deux", () => {
    expect(progressPointsFor(2, 4, 1)).toBe(67);
    expect(progressPointsFor(3, 4, 1)).toBe(33);
  });
  it("un joueur seul gagne le maximum", () => {
    expect(progressPointsFor(1, 1, 2)).toBe(200);
  });
});

describe("rankPlayers", () => {
  it("classe par score décroissant", () => {
    const r = rankPlayers(
      [{ playerId: "a", score: -50 }, { playerId: "b", score: 120 }, { playerId: "c", score: -70 }],
      3,
    );
    expect(r.map((p) => [p.playerId, p.rank])).toEqual([["b", 1], ["a", 2], ["c", 3]]);
    expect(r[0].progressPoints).toBe(300);
    expect(r[2].progressPoints).toBe(30);
  });

  it("les égalités partagent le rang", () => {
    const r = rankPlayers(
      [{ playerId: "a", score: 10 }, { playerId: "b", score: 10 }, { playerId: "c", score: 0 }, { playerId: "d", score: -20 }],
      1,
    );
    expect(r.map((p) => p.rank)).toEqual([1, 1, 3, 4]);
    expect(r[0].progressPoints).toBe(r[1].progressPoints);
    expect(r[0].progressPoints).toBe(100);
  });
});
