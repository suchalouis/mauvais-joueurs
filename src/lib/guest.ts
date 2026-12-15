/**
 * Session « invité » : jouer sans compte, sur son propre téléphone.
 *
 * Le navigateur garde un jeton aléatoire dans un cookie httpOnly ; la base n'en garde que l'empreinte
 * (players.guest_token_hash). Perdre le cookie, c'est perdre ce joueur : d'où l'invitation à créer un compte,
 * qui reprend alors le joueur invité (voir getCurrentPlayer).
 */
import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { players } from "@/db/schema";
import { GUEST_COOKIE } from "./guest-cookie";

const ONE_YEAR = 60 * 60 * 24 * 365;

export const hashGuestToken = (token: string) => createHash("sha256").update(token).digest("hex");

/** Le joueur invité de ce navigateur, ou null (pas de cookie, ou jeton inconnu / déjà repris par un compte). */
export async function getGuestPlayer() {
  const token = (await cookies()).get(GUEST_COOKIE)?.value;
  if (!token) return null;
  return (await db.query.players.findFirst({ where: eq(players.guestTokenHash, hashGuestToken(token)) })) ?? null;
}

/** Crée un joueur invité et pose son cookie. Seulement depuis une Server Action ou un Route Handler. */
export async function startGuestSession(displayName: string) {
  const token = randomBytes(32).toString("base64url");
  const [player] = await db
    .insert(players)
    .values({ displayName, guestTokenHash: hashGuestToken(token) })
    .returning();

  (await cookies()).set(GUEST_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: ONE_YEAR,
  });
  return player;
}

/** Oublie l'invité de ce navigateur (Server Action ou Route Handler). */
export async function endGuestSession() {
  (await cookies()).delete(GUEST_COOKIE);
}
