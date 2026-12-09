/**
 * Valeurs du formulaire (chaînes, une triplette par joueur) ↔ saisie de manche validée.
 * Champs : `bid_<id>`, `won_<id>`, `bonus_<id>`. Mêmes règles côté navigateur et serveur.
 */
import {
  scoreSkullKingRound,
  SkullKingInputError,
  type SkullKingRoundInput,
  type SkullKingRoundResult,
} from "./scoring";

export type SkullKingFormValues = Record<string, string>;

export type SkullKingBuildResult =
  | { ok: true; input: SkullKingRoundInput; result: SkullKingRoundResult }
  | { ok: false; error: string };

export const fieldKey = (kind: "bid" | "won" | "bonus", playerId: string) => `${kind}_${playerId}`;

const isBlank = (v: string | undefined) => v === undefined || v.trim() === "";

export function buildSkullKingInput(
  values: SkullKingFormValues,
  playerIds: string[],
  roundNumber: number,
): SkullKingBuildResult {
  const entries: SkullKingRoundInput["entries"] = [];
  for (const playerId of playerIds) {
    const bid = values[fieldKey("bid", playerId)];
    const won = values[fieldKey("won", playerId)];
    const bonus = values[fieldKey("bonus", playerId)];
    if (isBlank(bid) || isBlank(won)) return { ok: false, error: "Renseigne le pari et les plis de chaque joueur." };
    entries.push({
      playerId,
      bid: Number(bid),
      won: Number(won),
      // Un bonus laissé vide vaut 0.
      bonus: isBlank(bonus) ? 0 : Number(bonus),
    });
  }

  const input: SkullKingRoundInput = { entries };
  try {
    return { ok: true, input, result: scoreSkullKingRound(roundNumber, input, playerIds) };
  } catch (err) {
    if (err instanceof SkullKingInputError) return { ok: false, error: err.message };
    throw err;
  }
}

/** Remplit le formulaire à partir d'une manche enregistrée (modification). */
export function inputToSkullKingValues(input: SkullKingRoundInput): SkullKingFormValues {
  const values: SkullKingFormValues = {};
  for (const e of input.entries) {
    values[fieldKey("bid", e.playerId)] = String(e.bid);
    values[fieldKey("won", e.playerId)] = String(e.won);
    values[fieldKey("bonus", e.playerId)] = String(e.bonus);
  }
  return values;
}

/** Résumé d'une manche : « Léa 2/2 ✓ +20 · Max 0/1 ✗ » (plis gagnés / pari). */
export function summarizeSkullKingRound(input: SkullKingRoundInput, nameOf: (id: string) => string): string {
  return input.entries
    .map((e) => {
      const ok = e.bid === e.won;
      return `${nameOf(e.playerId)} ${e.won}/${e.bid} ${ok ? "✓" : "✗"}${ok && e.bonus ? ` +${e.bonus}` : ""}`;
    })
    .join(" · ");
}
