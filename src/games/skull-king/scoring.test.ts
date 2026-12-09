import { describe, expect, it } from "vitest";
import { scoreEntry, scoreSkullKingRound, SkullKingInputError } from "./scoring";

describe("scoreEntry", () => {
  it("pari réussi : 20 par pli", () => {
    expect(scoreEntry(5, { bid: 3, won: 3, bonus: 0 })).toBe(60);
  });
  it("pari raté : −10 par pli d'écart, dans les deux sens", () => {
    expect(scoreEntry(5, { bid: 3, won: 1, bonus: 0 })).toBe(-20);
    expect(scoreEntry(5, { bid: 1, won: 4, bonus: 0 })).toBe(-30);
  });
  it("pari 0 réussi : +10 × numéro de manche", () => {
    expect(scoreEntry(7, { bid: 0, won: 0, bonus: 0 })).toBe(70);
  });
  it("pari 0 raté : −10 × numéro de manche, quel que soit l'écart", () => {
    expect(scoreEntry(7, { bid: 0, won: 1, bonus: 0 })).toBe(-70);
    expect(scoreEntry(7, { bid: 0, won: 3, bonus: 0 })).toBe(-70);
  });
  it("bonus compté seulement si le pari est réussi", () => {
    expect(scoreEntry(4, { bid: 2, won: 2, bonus: 30 })).toBe(70);
    expect(scoreEntry(4, { bid: 2, won: 1, bonus: 30 })).toBe(-10);
  });
});

describe("scoreSkullKingRound", () => {
  const ids = ["a", "b", "c"];
  const entry = (playerId: string, bid: number, won: number, bonus = 0) => ({ playerId, bid, won, bonus });

  it("calcule une manche complète", () => {
    const r = scoreSkullKingRound(3, { entries: [entry("a", 2, 2, 20), entry("b", 1, 0), entry("c", 0, 1)] }, ids);
    expect(r.scores).toEqual({ a: 60, b: -10, c: -30 });
    expect(r.tricksWon).toBe(3);
  });

  it("accepte moins de plis que de cartes (plis annulés)", () => {
    expect(() => scoreSkullKingRound(3, { entries: [entry("a", 1, 1), entry("b", 0, 0), entry("c", 1, 1)] }, ids)).not.toThrow();
  });

  it("refuse plus de plis que le numéro de manche", () => {
    expect(() => scoreSkullKingRound(2, { entries: [entry("a", 1, 2), entry("b", 0, 1), entry("c", 0, 0)] }, ids)).toThrow(SkullKingInputError);
  });

  it("refuse un pari ou des plis hors limites", () => {
    expect(() => scoreSkullKingRound(2, { entries: [entry("a", 3, 0), entry("b", 0, 0), entry("c", 0, 0)] }, ids)).toThrow(SkullKingInputError);
    expect(() => scoreSkullKingRound(2, { entries: [entry("a", -1, 0), entry("b", 0, 0), entry("c", 0, 0)] }, ids)).toThrow(SkullKingInputError);
    expect(() => scoreSkullKingRound(2, { entries: [entry("a", 1, 0.5), entry("b", 0, 0), entry("c", 0, 0)] }, ids)).toThrow(SkullKingInputError);
    expect(() => scoreSkullKingRound(2, { entries: [entry("a", 0, 0, -10), entry("b", 0, 0), entry("c", 0, 0)] }, ids)).toThrow(SkullKingInputError);
  });

  it("refuse un joueur manquant, en trop ou en double", () => {
    expect(() => scoreSkullKingRound(2, { entries: [entry("a", 0, 0), entry("b", 0, 0)] }, ids)).toThrow(SkullKingInputError);
    expect(() => scoreSkullKingRound(2, { entries: [entry("a", 0, 0), entry("b", 0, 0), entry("z", 0, 0)] }, ids)).toThrow(SkullKingInputError);
    expect(() => scoreSkullKingRound(2, { entries: [entry("a", 0, 0), entry("a", 0, 0), entry("c", 0, 0)] }, ids)).toThrow(SkullKingInputError);
  });

  it("refuse une manche hors des 10 prévues", () => {
    const entries = [entry("a", 0, 0), entry("b", 0, 0), entry("c", 0, 0)];
    expect(() => scoreSkullKingRound(0, { entries }, ids)).toThrow(SkullKingInputError);
    expect(() => scoreSkullKingRound(11, { entries }, ids)).toThrow(SkullKingInputError);
  });
});
