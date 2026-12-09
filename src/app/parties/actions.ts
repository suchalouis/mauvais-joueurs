"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requirePlayer } from "@/lib/player";
import { isUuid } from "@/lib/group-input";
import { addRound, createMatch, deleteLastRound, deleteMatch, finishMatch, updateRound } from "@/lib/matches";

export type MatchFormState = { error?: string };

const field = (formData: FormData, key: string) => String(formData.get(key) ?? "");

export async function createMatchAction(_prev: MatchFormState, formData: FormData): Promise<MatchFormState> {
  const player = await requirePlayer();
  const groupId = field(formData, "groupId");
  const gameSlug = field(formData, "gameSlug");
  const playerIds = formData.getAll("playerId").map(String);
  if (!isUuid(groupId) || !playerIds.every(isUuid)) return { error: "Saisie invalide." };

  const result = await createMatch(groupId, player.id, gameSlug, playerIds);
  if (!result.ok) return { error: result.error };
  redirect(`/parties/${result.value.id}`);
}

/** Ajoute une donne, ou modifie celle dont l'identifiant est dans `roundId`. */
export async function saveRoundAction(_prev: MatchFormState, formData: FormData): Promise<MatchFormState> {
  const player = await requirePlayer();
  const matchId = field(formData, "matchId");
  const roundId = field(formData, "roundId");
  if (!isUuid(matchId) || (roundId && !isUuid(roundId))) return { error: "Saisie invalide." };

  // Tous les champs texte du formulaire ; chaque jeu lit ceux qui le concernent.
  const values: Record<string, string> = {};
  for (const [key, value] of formData.entries()) if (typeof value === "string") values[key] = value;

  const result = roundId
    ? await updateRound(matchId, roundId, player.id, values)
    : await addRound(matchId, player.id, values);
  if (!result.ok) return { error: result.error };

  revalidatePath(`/parties/${matchId}`);
  // Retour à la page sans ?donne=… : sort du mode modification et vide le formulaire.
  redirect(`/parties/${matchId}`);
}

export async function deleteLastRoundAction(formData: FormData) {
  const player = await requirePlayer();
  const matchId = field(formData, "matchId");
  if (!isUuid(matchId)) return;
  await deleteLastRound(matchId, player.id);
  revalidatePath(`/parties/${matchId}`);
  redirect(`/parties/${matchId}`);
}

export async function finishMatchAction(formData: FormData) {
  const player = await requirePlayer();
  const matchId = field(formData, "matchId");
  if (!isUuid(matchId)) return;
  await finishMatch(matchId, player.id);
  revalidatePath(`/parties/${matchId}`);
  redirect(`/parties/${matchId}`);
}

export async function deleteMatchAction(formData: FormData) {
  const player = await requirePlayer();
  const matchId = field(formData, "matchId");
  if (!isUuid(matchId)) return;
  const result = await deleteMatch(matchId, player.id);
  if (!result.ok) return;
  revalidatePath(`/groupes/${result.value.groupId}`);
  redirect(`/groupes/${result.value.groupId}`);
}
