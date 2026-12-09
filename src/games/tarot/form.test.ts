import { describe, expect, it } from "vitest";
import { buildTarotInput, DEFAULT_VALUES, inputToValues, type TarotFormValues } from "./form";
import { summarizeRound } from "./labels";

const four = ["a", "b", "c", "d"];
const five = [...four, "e"];
const base: TarotFormValues = { ...DEFAULT_VALUES, takerId: "a", contract: "garde", oudlers: "2", points: "51" };

describe("buildTarotInput", () => {
  it("construit une donne valide et calcule le résultat", () => {
    const r = buildTarotInput(base, four);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.result.scores).toEqual({ a: 210, b: -70, c: -70, d: -70 });
      expect(r.input).not.toHaveProperty("playerIds");
    }
  });

  it("refuse les saisies incomplètes ou invalides", () => {
    expect(buildTarotInput({ ...base, takerId: "" }, four)).toMatchObject({ ok: false });
    expect(buildTarotInput({ ...base, points: "" }, four)).toMatchObject({ ok: false });
    expect(buildTarotInput({ ...base, points: "92" }, four)).toMatchObject({ ok: false });
    expect(buildTarotInput({ ...base, points: "12.5" }, four)).toMatchObject({ ok: false });
    expect(buildTarotInput({ ...base, contract: "nimporte" }, four)).toMatchObject({ ok: false });
    expect(buildTarotInput({ ...base, oudlers: "4" }, four)).toMatchObject({ ok: false });
    expect(buildTarotInput({ ...base, takerId: "zzz" }, four)).toMatchObject({ ok: false });
  });

  it("exige le partenaire à 5 joueurs, et l'ignore à 4", () => {
    expect(buildTarotInput(base, five)).toMatchObject({ ok: false });
    expect(buildTarotInput({ ...base, partnerId: "c" }, five)).toMatchObject({ ok: true });
    const r = buildTarotInput({ ...base, partnerId: "c" }, four);
    expect(r.ok && r.input.partnerId).toBeFalsy();
  });

  it("prend en compte petit au bout, poignée et chelem", () => {
    const r = buildTarotInput(
      { ...base, oudlers: "1", points: "41", petitAuBout: "defense", poignee: "simple", chelem: "" },
      four,
    );
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.input.poignees).toEqual(["simple"]);
  });

  it("round-trip : inputToValues reconstruit le formulaire", () => {
    const r = buildTarotInput({ ...base, partnerId: "c", poignee: "double", petitAuBout: "attack" }, five);
    expect(r.ok).toBe(true);
    if (r.ok) {
      const again = buildTarotInput(inputToValues(r.input), five);
      expect(again).toEqual(r);
    }
  });
});

describe("summarizeRound", () => {
  it("résume la donne", () => {
    const r = buildTarotInput({ ...base, petitAuBout: "attack" }, four);
    if (!r.ok) throw new Error("invalide");
    expect(summarizeRound(r.input, (id) => id.toUpperCase())).toBe(
      "A · Garde · 2 bouts · 51 pts (+10) · petit au bout attaque",
    );
  });
});
