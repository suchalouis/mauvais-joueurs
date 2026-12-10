import { describe, expect, it } from "vitest";
import { dealerSeat, moveSeat, seatPosition, shuffled, tableTurn } from "./seating";

const seeded = (seed: number) => {
  let x = seed;
  return () => ((x = (x * 1664525 + 1013904223) % 4294967296) / 4294967296);
};

describe("moveSeat", () => {
  it("échange avec la voisine", () => {
    expect(moveSeat(["a", "b", "c"], 1, -1)).toEqual(["b", "a", "c"]);
    expect(moveSeat(["a", "b", "c"], 1, 1)).toEqual(["a", "c", "b"]);
  });
  it("ne fait rien aux extrémités ni hors liste, et ne modifie pas l'original", () => {
    const o = ["a", "b", "c"];
    expect(moveSeat(o, 0, -1)).toEqual(["a", "b", "c"]);
    expect(moveSeat(o, 2, 1)).toEqual(["a", "b", "c"]);
    expect(moveSeat(o, 9, 1)).toEqual(["a", "b", "c"]);
    expect(moveSeat(o, 1, 1)).not.toBe(o);
    expect(o).toEqual(["a", "b", "c"]);
  });
});

describe("shuffled", () => {
  it("garde les mêmes éléments sans modifier l'original", () => {
    const o = [1, 2, 3, 4, 5, 6];
    const s = shuffled(o, seeded(3));
    expect([...s].sort()).toEqual(o);
    expect(o).toEqual([1, 2, 3, 4, 5, 6]);
  });
  it("change bien l'ordre selon l'aléa", () => {
    const o = [1, 2, 3, 4, 5, 6, 7, 8];
    expect(new Set([1, 2, 3, 4, 5].map((s) => shuffled(o, seeded(s)).join())).size).toBeGreaterThan(1);
  });
  it("tire chaque joueur comme premier à peu près aussi souvent", () => {
    const rng = seeded(11);
    const first = new Map<number, number>();
    for (let i = 0; i < 4000; i++) {
      const f = shuffled([0, 1, 2, 3], rng)[0];
      first.set(f, (first.get(f) ?? 0) + 1);
    }
    for (const n of first.values()) expect(n).toBeGreaterThan(850);
  });
});

describe("donneur", () => {
  it("la 1re donne est au premier de la liste", () => {
    expect(dealerSeat(4, 1, "clockwise")).toBe(0);
    expect(dealerSeat(4, 1, "counterclockwise")).toBe(0);
  });
  it("sens des aiguilles : le donneur passe au voisin suivant, et la rotation boucle", () => {
    expect([1, 2, 3, 4, 5, 6].map((r) => dealerSeat(4, r, "clockwise"))).toEqual([0, 1, 2, 3, 0, 1]);
  });
  it("sens inverse (tarot) : le donneur passe au voisin de droite", () => {
    expect([1, 2, 3, 4, 5].map((r) => dealerSeat(4, r, "counterclockwise"))).toEqual([0, 3, 2, 1, 0]);
  });
  it("tourne aussi dans les longues parties (10 manches, 3 joueurs)", () => {
    expect(Array.from({ length: 10 }, (_, i) => dealerSeat(3, i + 1, "clockwise"))).toEqual([0, 1, 2, 0, 1, 2, 0, 1, 2, 0]);
  });
  it("refuse une table vide ou un numéro de donne invalide", () => {
    expect(() => dealerSeat(0, 1, "clockwise")).toThrow();
    expect(() => dealerSeat(3, 0, "clockwise")).toThrow();
  });
});

describe("tableTurn", () => {
  const order = ["Léa", "Max", "Inès", "Tom"];
  it("au Skull King, celui qui commence est à gauche du donneur (sens des aiguilles)", () => {
    expect(tableTurn(order, 1, "clockwise")).toMatchObject({ dealer: "Léa", leader: "Max" });
    expect(tableTurn(order, 4, "clockwise")).toMatchObject({ dealer: "Tom", leader: "Léa" });
  });
  it("au tarot, la donne passe à droite et le jeu commence à droite du donneur", () => {
    expect(tableTurn(order, 1, "counterclockwise")).toMatchObject({ dealer: "Léa", leader: "Tom" });
    expect(tableTurn(order, 2, "counterclockwise")).toMatchObject({ dealer: "Tom", leader: "Inès" });
  });
  it("à deux joueurs, ils alternent", () => {
    expect([1, 2, 3].map((r) => tableTurn(["A", "B"], r, "clockwise").dealer)).toEqual(["A", "B", "A"]);
  });
});

describe("seatPosition", () => {
  it("place le premier en haut, puis dans le sens des aiguilles d'une montre", () => {
    expect(seatPosition(0, 4)).toEqual({ left: 50, top: 12 });
    expect(seatPosition(1, 4)).toEqual({ left: 88, top: 50 });
    expect(seatPosition(2, 4)).toEqual({ left: 50, top: 88 });
    expect(seatPosition(3, 4)).toEqual({ left: 12, top: 50 });
  });
  it("garde tout le monde dans le carré", () => {
    for (let i = 0; i < 18; i++) {
      const { left, top } = seatPosition(i, 18);
      expect(left).toBeGreaterThanOrEqual(0);
      expect(left).toBeLessThanOrEqual(100);
      expect(top).toBeGreaterThanOrEqual(0);
      expect(top).toBeLessThanOrEqual(100);
    }
  });
});
