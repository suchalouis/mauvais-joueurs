import "server-only";
import { connection } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { players } from "@/db/schema";
import { auth } from "@/lib/auth/server";

export type Player = typeof players.$inferSelect;

/**
 * Retourne le profil joueur de l'utilisateur connecté, en le créant à la première visite.
 * Retourne null si personne n'est connecté.
 */
export async function getCurrentPlayer(): Promise<Player | null> {
  // Attend une vraie requête : le prérendu s'arrête ici. Sans ça, le SDK d'auth lit les cookies
  // pendant le prérendu, React rejette l'appel une fois le prérendu fini, et le SDK journalise
  // cette rejection normale comme une erreur à chaque visite (sans effet pour l'utilisateur).
  await connection();

  const { data: session } = await auth.getSession();
  const user = session?.user;
  if (!user) return null;

  const existing = await db.query.players.findFirst({ where: eq(players.authUserId, user.id) });
  if (existing) return existing;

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
