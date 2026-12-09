"use server";

import { redirect } from "next/navigation";
import { requirePlayer } from "@/lib/player";
import { isUuid } from "@/lib/group-input";
import { abandonWolf, createWolfMatch, parseEnabledRoles, wolfAct, wolfForce } from "@/lib/wolf";
import type { Action, WolfView } from "@/games/loup-garou/engine";

export type WolfFormState = { error?: string };
export type WolfActionResult = { error: string } | { view: WolfView };

export async function createWolfMatchAction(_prev: WolfFormState, formData: FormData): Promise<WolfFormState> {
  const player = await requirePlayer();
  const groupId = String(formData.get("groupId") ?? "");
  const playerIds = formData.getAll("playerId").map(String);
  const roles = formData.getAll("role").map(String);
  if (!isUuid(groupId) || !playerIds.every(isUuid)) return { error: "Saisie invalide." };

  const result = await createWolfMatch(groupId, player.id, playerIds, parseEnabledRoles(roles));
  if (!result.ok) return { error: result.error };
  redirect(`/parties/${result.value.id}`);
}

const isId = (v: unknown): v is string => typeof v === "string" && isUuid(v);

/** Valide la forme de l'action reçue du navigateur (le moteur vérifie ensuite les règles). */
function parseAction(raw: unknown): Action | null {
  if (!raw || typeof raw !== "object") return null;
  const a = raw as Record<string, unknown>;
  switch (a.type) {
    case "ready":
      return { type: "ready" };
    case "cupidon":
      return isId(a.a) && isId(a.b) ? { type: "cupidon", a: a.a, b: a.b } : null;
    case "voyante":
    case "loup":
    case "chasseur":
    case "vote":
      return isId(a.target) ? { type: a.type, target: a.target } : null;
    case "sorciere":
      if (a.poison !== undefined && !isId(a.poison)) return null;
      return { type: "sorciere", save: a.save === true, poison: a.poison as string | undefined };
    default:
      return null;
  }
}

export async function wolfActAction(matchId: string, raw: unknown): Promise<WolfActionResult> {
  const player = await requirePlayer();
  const action = parseAction(raw);
  if (!isUuid(matchId) || !action) return { error: "Action invalide." };
  const result = await wolfAct(matchId, player.id, action);
  return result.ok ? { view: result.value } : { error: result.error };
}

export async function wolfForceAction(matchId: string): Promise<WolfActionResult> {
  const player = await requirePlayer();
  if (!isUuid(matchId)) return { error: "Action invalide." };
  const result = await wolfForce(matchId, player.id);
  return result.ok ? { view: result.value } : { error: result.error };
}

export async function abandonWolfAction(formData: FormData) {
  const player = await requirePlayer();
  const matchId = String(formData.get("matchId") ?? "");
  if (!isUuid(matchId)) return;
  const result = await abandonWolf(matchId, player.id);
  if (result.ok) redirect(`/groupes/${result.value.groupId}`);
}
