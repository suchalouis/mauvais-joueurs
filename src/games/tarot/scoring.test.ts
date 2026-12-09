import { describe, expect, it } from "vitest";
import { scoreTarotRound, totalScores, TarotInputError } from "./scoring";

const four = ["a", "b", "c", "d"];
const five = ["a", "b", "c", "d", "e"];
const sum = (s: Record<string, number>) => Object.values(s).reduce((x, y) => x + y, 0);

describe("scoreTarotRound", () => {
  it("garde gagnée de 10 avec 2 bouts à 4 joueurs", () => {
    const r = scoreTarotRound({ playerIds: four, takerId: "a", contract: "garde", oudlers: 2, points: 51 });
    expect(r.won).toBe(true);
    expect(r.unit).toBe(70); // (25 + 10) × 2
    expect(r.scores).toEqual({ a: 210, b: -70, c: -70, d: -70 });
  });

  it("contrat fait « de 0 » = gagné", () => {
    const r = scoreTarotRound({ playerIds: four, takerId: "a", contract: "petite", oudlers: 1, points: 51 });
    expect(r.won).toBe(true);
    expect(r.unit).toBe(25);
  });

  it("petite chutée de 6 sans bout", () => {
    const r = scoreTarotRound({ playerIds: four, takerId: "b", contract: "petite", oudlers: 0, points: 50 });
    expect(r.won).toBe(false);
    expect(r.scores).toEqual({ a: 31, b: -93, c: 31, d: 31 });
  });

  it("petit au bout multiplié par le contrat, même pour la défense", () => {
    const r = scoreTarotRound({
      playerIds: four, takerId: "a", contract: "garde_sans", oudlers: 3, points: 36, petitAuBout: "defense",
    });
    expect(r.unit).toBe(25 * 4 - 10 * 4); // 60
  });

  it("poignée acquise au camp vainqueur, non multipliée", () => {
    const r = scoreTarotRound({
      playerIds: four, takerId: "a", contract: "garde", oudlers: 1, points: 41, poignees: ["simple"],
    });
    // chute de 10 : -(35 × 2) - 20
    expect(r.unit).toBe(-90);
  });

  it("chelem annoncé et réussi", () => {
    const r = scoreTarotRound({
      playerIds: four, takerId: "a", contract: "garde_contre", oudlers: 3, points: 91, chelem: "announced_made",
    });
    expect(r.unit).toBe((25 + 55) * 6 + 400);
  });

  it("à 3 joueurs le preneur prend ×2", () => {
    const r = scoreTarotRound({ playerIds: ["a", "b", "c"], takerId: "c", contract: "petite", oudlers: 2, points: 46 });
    expect(r.scores).toEqual({ a: -30, b: -30, c: 60 });
  });

  it("à 5 joueurs : preneur ×2, partenaire ×1", () => {
    const r = scoreTarotRound({
      playerIds: five, takerId: "a", partnerId: "c", contract: "garde", oudlers: 2, points: 45,
    });
    expect(r.scores).toEqual({ a: 116, b: -58, c: 58, d: -58, e: -58 });
  });

  it("à 5 joueurs, preneur appelé seul : ×4", () => {
    const r = scoreTarotRound({
      playerIds: five, takerId: "a", partnerId: "a", contract: "petite", oudlers: 1, points: 51,
    });
    expect(r.scores.a).toBe(100);
    expect(r.scores.b).toBe(-25);
  });

  it("la somme des scores vaut toujours 0", () => {
    for (const players of [["a", "b", "c"], four, five]) {
      for (const points of [0, 30, 56, 91]) {
        const r = scoreTarotRound({
          playerIds: players, takerId: "a", partnerId: players.length === 5 ? "b" : undefined,
          contract: "garde", oudlers: 1, points, petitAuBout: "attack", poignees: ["double"],
        });
        expect(sum(r.scores)).toBe(0);
      }
    }
  });

  it("rejette les saisies invalides", () => {
    expect(() => scoreTarotRound({ playerIds: four, takerId: "z", contract: "garde", oudlers: 0, points: 50 }))
      .toThrow(TarotInputError);
    expect(() => scoreTarotRound({ playerIds: four, takerId: "a", contract: "garde", oudlers: 0, points: 92 }))
      .toThrow(TarotInputError);
    expect(() => scoreTarotRound({ playerIds: five, takerId: "a", contract: "garde", oudlers: 0, points: 50 }))
      .toThrow(TarotInputError);
  });
});

describe("totalScores", () => {
  it("additionne les donnes", () => {
    expect(totalScores([{ a: 10, b: -10 }, { a: -5, b: 5 }])).toEqual({ a: 5, b: -5 });
  });
});
