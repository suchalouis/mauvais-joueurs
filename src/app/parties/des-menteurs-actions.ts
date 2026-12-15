"use server";

import { redirect } from "next/navigation";
import { requirePlayer } from "@/lib/player";
import { isUuid } from "@/lib/group-input";
import { abandonDice, createDiceMatch, diceAct, diceKick } from "@/lib/dice";
import type { Action, DiceView } from "@/games/des-menteurs/engine";

export type DiceFormState = { error?: string };
export type DiceActionResult = { error: string } | { view: DiceView };

export async function createDiceMatchAction(_prev: DiceFormState, formData: FormData): Promise<DiceFormState> {
  const player = await requirePlayer();
  const groupId = String(formData.get("groupId") ?? "");
  const playerIds = formData.getAll("playerId").map(String);
  if (!isUuid(groupId) || !playerIds.every(isUuid)) return { error: "Saisie invalide." };

  const result = await createDiceMatch(groupId, player.id, playerIds);
  if (!result.ok) return { error: result.error };
  redirect(`/parties/${result.value.id}`);
}

/** Valide la forme de l'action reçue du navigateur (le moteur vérifie ensuite les règles). */
function parseAction(raw: unknown): Action | null {
  if (!raw || typeof raw !== "object") return null;
  const a = raw as Record<string, unknown>;
  switch (a.type) {
    case "bid":
      return typeof a.qty === "number" && typeof a.face === "number" ? { type: "bid", qty: a.qty, face: a.face } : null;
    case "challenge":
      return { type: "challenge" };
    case "next":
      return { type: "next" };
    default:
      return null;
  }
}

export async function diceActAction(matchId: string, raw: unknown): Promise<DiceActionResult> {
  const player = await requirePlayer();
  const action = parseAction(raw);
  if (!isUuid(matchId) || !action) return { error: "Action invalide." };
  const result = await diceAct(matchId, player.id, action);
  return result.ok ? { view: result.value } : { error: result.error };
}

export async function diceKickAction(matchId: string): Promise<DiceActionResult> {
  const player = await requirePlayer();
  if (!isUuid(matchId)) return { error: "Action invalide." };
  const result = await diceKick(matchId, player.id);
  return result.ok ? { view: result.value } : { error: result.error };
}

export async function abandonDiceAction(formData: FormData) {
  const player = await requirePlayer();
  const matchId = String(formData.get("matchId") ?? "");
  if (!isUuid(matchId)) return;
  const result = await abandonDice(matchId, player.id);
  if (result.ok) redirect(`/groupes/${result.value.groupId}`);
}
