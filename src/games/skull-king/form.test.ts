import { describe, expect, it } from "vitest";
import { buildSkullKingInput, fieldKey, inputToSkullKingValues, summarizeSkullKingRound } from "./form";

const ids = ["a", "b", "c"];
const values = (rows: Record<string, [string, string, string?]>) => {
  const v: Record<string, string> = {};
  for (const [id, [bid, won, bonus]] of Object.entries(rows)) {
    v[fieldKey("bid", id)] = bid;
    v[fieldKey("won", id)] = won;
    if (bonus !== undefined) v[fieldKey("bonus", id)] = bonus;
  }
  return v;
};

describe("buildSkullKingInput", () => {
  it("construit une manche valide et calcule les points", () => {
    const r = buildSkullKingInput(values({ a: ["2", "2", "20"], b: ["1", "0"], c: ["0", "1"] }), ids, 3);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.result.scores).toEqual({ a: 60, b: -10, c: -30 });
  });

  it("un bonus vide vaut 0", () => {
    const r = buildSkullKingInput(values({ a: ["1", "1"], b: ["0", "0"], c: ["1", "1"] }), ids, 3);
    expect(r.ok && r.input.entries[0].bonus).toBe(0);
  });

  it("refuse un pari ou des plis non renseignés", () => {
    expect(buildSkullKingInput(values({ a: ["", "1"], b: ["0", "0"], c: ["0", "0"] }), ids, 3)).toMatchObject({ ok: false });
    expect(buildSkullKingInput(values({ a: ["1", " "], b: ["0", "0"], c: ["0", "0"] }), ids, 3)).toMatchObject({ ok: false });
    expect(buildSkullKingInput({}, ids, 3)).toMatchObject({ ok: false });
  });

  it("remonte les erreurs de règles (trop de plis, pari hors limite)", () => {
    expect(buildSkullKingInput(values({ a: ["1", "2"], b: ["0", "1"], c: ["0", "0"] }), ids, 2)).toMatchObject({ ok: false });
    expect(buildSkullKingInput(values({ a: ["5", "0"], b: ["0", "0"], c: ["0", "0"] }), ids, 2)).toMatchObject({ ok: false });
    expect(buildSkullKingInput(values({ a: ["x", "0"], b: ["0", "0"], c: ["0", "0"] }), ids, 2)).toMatchObject({ ok: false });
  });

  it("round-trip : inputToSkullKingValues reconstruit le formulaire", () => {
    const first = buildSkullKingInput(values({ a: ["2", "2", "20"], b: ["1", "0", "0"], c: ["0", "1", "0"] }), ids, 3);
    if (!first.ok) throw new Error("invalide");
    expect(buildSkullKingInput(inputToSkullKingValues(first.input), ids, 3)).toEqual(first);
  });
});

describe("summarizeSkullKingRound", () => {
  it("résume plis gagnés / pari, réussite et bonus", () => {
    const r = buildSkullKingInput(values({ a: ["2", "2", "20"], b: ["1", "0", "30"], c: ["0", "1"] }), ids, 3);
    if (!r.ok) throw new Error("invalide");
    // Le bonus d'un pari raté n'est pas affiché : il ne compte pas.
    expect(summarizeSkullKingRound(r.input, (id) => id.toUpperCase())).toBe("A 2/2 ✓ +20 · B 0/1 ✗ · C 1/0 ✗");
  });
});
