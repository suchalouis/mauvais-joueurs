import "server-only";
import { connection } from "next/server";
import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { players } from "@/db/schema";
import { auth } from "@/lib/auth/server";
import { getGuestPlayer } from "@/lib/guest";

export type Player = typeof players.$inferSelect;

/** Joueur sans compte (session invité sur ce navigateur). */
export const isGuestPlayer = (player: Player) => player.authUserId === null;

/**
 * Retourne le joueur de ce navigateur : celui du compte connecté (créé à la première visite),
 * sinon celui de la session invité (src/lib/guest.ts), sinon null.
 *
 * Un invité qui se connecte à un compte encore sans joueur garde ses groupes et ses parties :
 * son joueur invité devient celui du compte.
 */
export async function getCurrentPlayer(): Promise<Player | null> {
  // Attend une vraie requête : le prérendu s'arrête ici. Sans ça, le SDK d'auth lit les cookies
  // pendant le prérendu, React rejette l'appel une fois le prérendu fini, et le SDK journalise
  // cette rejection normale comme une erreur à chaque visite (sans effet pour l'utilisateur).
  await connection();

  const { data: session } = await auth.getSession();
  const user = session?.user;
  if (!user) return getGuestPlayer();

  const existing = await db.query.players.findFirst({ where: eq(players.authUserId, user.id) });
  if (existing) return existing;

  const guest = await getGuestPlayer();
  if (guest) {
    try {
      const [adopted] = await db
        .update(players)
        .set({ authUserId: user.id, guestTokenHash: null, displayName: user.name || guest.displayName })
        .where(and(eq(players.id, guest.id), isNull(players.authUserId)))
        .returning();
      if (adopted) return adopted;
    } catch {
      // Création concurrente du joueur du compte (contrainte unique) : on retombe sur le cas normal.
    }
  }

  const [created] = await db
    .insert(players)
    .values({
      authUserId: user.id,
      displayName: user.name || user.email.split("@")[0],
      avatarUrl: user.image ?? null,
    })
    .onConflictDoNothing({ target: players.authUserId })
    .returning();

  // En cas de création concurrente, on relit la ligne existante.
  return created ?? (await db.query.players.findFirst({ where: eq(players.authUserId, user.id) })) ?? null;
}

/** Comme getCurrentPlayer, mais lève une erreur si personne n'est connecté (Server Actions). */
export async function requirePlayer(): Promise<Player> {
  const player = await getCurrentPlayer();
  if (!player) throw new Error("Non connecté");
  return player;
}
