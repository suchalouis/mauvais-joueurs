"use server";

import { redirect } from "next/navigation";
import { getCurrentPlayer } from "@/lib/player";
import { startGuestSession } from "@/lib/guest";
import { cleanName } from "@/lib/group-input";
import { safeRedirect } from "@/lib/safe-redirect";

export type GuestFormState = { error?: string; name?: string };

/** « Jouer sans compte » : crée un joueur invité sur ce navigateur, avec le nom choisi. */
export async function continueAsGuestAction(_prev: GuestFormState, formData: FormData): Promise<GuestFormState> {
  const raw = String(formData.get("name") ?? "");
  const redirectTo = safeRedirect(formData.get("redirectTo"));

  // Déjà un joueur (double envoi, autre onglet) : on n'en crée pas un second.
  if (await getCurrentPlayer()) redirect(redirectTo);

  const name = cleanName(raw);
  if (!name) return { error: "Choisis un nom (30 caractères maximum).", name: raw };

  await startGuestSession(name);
  redirect(redirectTo);
}
