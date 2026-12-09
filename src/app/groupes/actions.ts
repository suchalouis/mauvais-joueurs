"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requirePlayer } from "@/lib/player";
import { cleanName, isUuid, isValidInviteCode, normalizeInviteCode } from "@/lib/group-input";
import { addGuest, createGroup, deleteGroup, joinGroup, removeMember } from "@/lib/groups";

export type GroupFormState = { error?: string; ok?: boolean };

const field = (formData: FormData, key: string) => String(formData.get(key) ?? "");

export async function createGroupAction(_prev: GroupFormState, formData: FormData): Promise<GroupFormState> {
  const player = await requirePlayer();
  const name = cleanName(field(formData, "name"), 40);
  if (!name) return { error: "Donne un nom au groupe (40 caractères maximum)." };

  const result = await createGroup(player.id, name);
  if (!result.ok) return { error: result.error };
  redirect(`/groupes/${result.value.id}`);
}

export async function joinGroupAction(_prev: GroupFormState, formData: FormData): Promise<GroupFormState> {
  const player = await requirePlayer();
  const code = normalizeInviteCode(field(formData, "code"));
  if (!isValidInviteCode(code)) return { error: "Le code d'invitation doit faire 6 caractères." };

  const result = await joinGroup(player.id, code);
  if (!result.ok) return { error: result.error };
  redirect(`/groupes/${result.value.groupId}`);
}

export async function addGuestAction(_prev: GroupFormState, formData: FormData): Promise<GroupFormState> {
  const player = await requirePlayer();
  const groupId = field(formData, "groupId");
  if (!isUuid(groupId)) return { error: "Groupe invalide." };
  const name = cleanName(field(formData, "name"));
  if (!name) return { error: "Donne un nom à l'invité (30 caractères maximum)." };

  const result = await addGuest(groupId, player.id, name);
  if (!result.ok) return { error: result.error };
  revalidatePath(`/groupes/${groupId}`);
  return { ok: true };
}

/** Retire un membre, ou quitte le groupe si `playerId` est le joueur connecté. */
export async function removeMemberAction(formData: FormData) {
  const player = await requirePlayer();
  const groupId = field(formData, "groupId");
  const targetId = field(formData, "playerId");
  if (!isUuid(groupId) || !isUuid(targetId)) return;

  const result = await removeMember(groupId, player.id, targetId);
  if (!result.ok) return;
  revalidatePath("/groupes");
  if (targetId === player.id) redirect("/groupes");
  revalidatePath(`/groupes/${groupId}`);
}

export async function deleteGroupAction(formData: FormData) {
  const player = await requirePlayer();
  const groupId = field(formData, "groupId");
  if (!isUuid(groupId)) return;

  const result = await deleteGroup(groupId, player.id);
  if (!result.ok) return;
  revalidatePath("/groupes");
  redirect("/groupes");
}
