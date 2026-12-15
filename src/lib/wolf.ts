/**
 * Parties de loup-garou en « mode jeu » : l'état complet vit dans `matches.public_state`
 * (jamais renvoyé tel quel : seulement `viewFor`) et chaque action est appliquée par le moteur.
 *
 * Plusieurs joueurs agissent en même temps (votes, loups) : la mise à jour est conditionnée à la
 * version lue (verrou optimiste) et rejouée sur l'état frais en cas de conflit.
 */
import { and, eq, inArray, sql } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import { db } from "@/db";
import { groupMembers, matchPlayers, matches, players } from "@/db/schema";
import { getGame } from "@/games/catalog";
import {
  act,
  createGame,
  force,
  viewFor,
  SPECIAL_ROLES,
  type Action,
  type EngineResult,
  type SpecialRole,
  type WolfState,
  type WolfView,
} from "@/games/loup-garou/engine";
import { progressPointsFor } from "./progression";
import { getRole, type Result } from "./groups";

const ok = <T>(value: T): Result<T> => ({ ok: true, value });
const fail = (error: string): Result<never> => ({ ok: false, error });

export const WOLF_SLUG = "loup-garou";

export function parseEnabledRoles(values: string[]): SpecialRole[] {
  return SPECIAL_ROLES.filter((r) => values.includes(r));
}

export async function createWolfMatch(
  groupId: string,
  requesterId: string,
  playerIds: string[],
  enabled: SpecialRole[],
): Promise<Result<{ id: string }>> {
  if (!(await getRole(groupId, requesterId))) return fail("Tu ne fais pas partie de ce groupe.");

  const game = getGame(WOLF_SLUG)!;
  const ids = [...new Set(playerIds)];
  if (ids.length < game.minPlayers || ids.length > game.maxPlayers) {
    return fail(`Le loup-garou se joue de ${game.minPlayers} à ${game.maxPlayers} joueurs.`);
  }

  // Chacun joue sur son téléphone (avec un compte ou en invité), et doit être membre du groupe.
  const rows = await db
    .select({ id: players.id, name: players.displayName, authUserId: players.authUserId, guestTokenHash: players.guestTokenHash })
    .from(players)
    .innerJoin(groupMembers, and(eq(groupMembers.playerId, players.id), eq(groupMembers.groupId, groupId)))
    .where(inArray(players.id, ids));
  if (rows.length !== ids.length) return fail("Tous les joueurs doivent faire partie du groupe.");
  const guest = rows.find((r) => r.authUserId === null && r.guestTokenHash === null);
  if (guest) return fail(`${guest.name} a été ajouté à la main : chaque joueur doit jouer depuis son téléphone.`);

  const state = createGame({
    playerIds: ids,
    names: Object.fromEntries(rows.map((r) => [r.id, r.name])),
    hostId: requesterId,
    enabled,
  });

  const id = crypto.randomUUID();
  await db.batch([
    db.insert(matches).values({
      id,
      groupId,
      gameSlug: WOLF_SLUG,
      mode: "play",
      status: "in_progress",
      settings: { enabledRoles: enabled },
      publicState: state,
    }),
    db.insert(matchPlayers).values(ids.map((playerId, seat) => ({ matchId: id, playerId, seat }))),
  ]);
  return ok({ id });
}

export type WolfMatchInfo = {
  view: WolfView;
  groupId: string;
  groupName: string;
  status: "lobby" | "in_progress" | "finished" | "abandoned";
};

async function loadRow(matchId: string, requesterId: string) {
  const match = await db.query.matches.findFirst({ where: eq(matches.id, matchId) });
  if (!match || match.mode !== "play" || match.gameSlug !== WOLF_SLUG || !match.publicState) return null;
  if (!(await getRole(match.groupId, requesterId))) return null;
  return { match, state: match.publicState as WolfState };
}

/** Vue de la partie pour ce joueur, réservée aux membres du groupe (null sinon). */
export async function getWolfView(matchId: string, requesterId: string): Promise<WolfMatchInfo | null> {
  const row = await loadRow(matchId, requesterId);
  if (!row) return null;
  const group = await db.query.groups.findFirst({ where: (g, { eq }) => eq(g.id, row.match.groupId) });
  return {
    view: viewFor(row.state, requesterId),
    groupId: row.match.groupId,
    groupName: group?.name ?? "",
    status: row.match.status,
  };
}

/** Sondage : la vue seulement si elle a changé depuis `knownVersion` (très léger sinon). */
export async function pollWolfView(matchId: string, requesterId: string, knownVersion: number) {
  const row = await loadRow(matchId, requesterId);
  if (!row) return null;
  if (row.state.version === knownVersion) return { unchanged: true as const, status: row.match.status };
  return { unchanged: false as const, view: viewFor(row.state, requesterId), status: row.match.status };
}

const MAX_ATTEMPTS = 6;

/** Applique `step` à l'état courant et l'enregistre, en rejouant en cas de conflit de version. */
async function mutate(
  matchId: string,
  requesterId: string,
  step: (state: WolfState) => EngineResult,
): Promise<Result<WolfView>> {
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const row = await loadRow(matchId, requesterId);
    if (!row) return fail("Partie introuvable.");
    if (row.match.status !== "in_progress") return fail("Cette partie est terminée.");

    const next = step(row.state);
    if (!next.ok) return fail(next.error);

    const updated = await db
      .update(matches)
      .set({ publicState: next.state })
      .where(
        and(
          eq(matches.id, matchId),
          eq(matches.status, "in_progress"),
          sql`(${matches.publicState} ->> 'version')::int = ${row.state.version}`,
        ),
      )
      .returning({ id: matches.id });

    if (updated.length > 0) {
      if (next.state.phase === "over") await finalize(matchId, next.state);
      return ok(viewFor(next.state, requesterId));
    }
    // Quelqu'un a agi entre-temps : on relit et on rejoue.
  }
  return fail("Beaucoup d'actions en même temps, réessaie.");
}

export const wolfAct = (matchId: string, requesterId: string, action: Action) =>
  mutate(matchId, requesterId, (s) => act(s, requesterId, action));

export const wolfForce = (matchId: string, requesterId: string) =>
  mutate(matchId, requesterId, (s) => force(s, requesterId));

/**
 * Fin de partie : vainqueurs au rang 1 (100 × poids du jeu), les autres derniers (participation).
 * Idempotent : deux appels simultanés écrivent les mêmes valeurs.
 */
async function finalize(matchId: string, state: WolfState) {
  const n = state.order.length;
  const weight = getGame(WOLF_SLUG)?.weight ?? 1;
  const won = new Set(state.winners);

  const queries: BatchItem<"pg">[] = [
    ...state.order.map((playerId) => {
      const rank = won.has(playerId) ? 1 : n;
      return db
        .update(matchPlayers)
        .set({ finalScore: won.has(playerId) ? 1 : 0, rank, progressPoints: progressPointsFor(rank, n, weight) })
        .where(and(eq(matchPlayers.matchId, matchId), eq(matchPlayers.playerId, playerId)));
    }),
    db.update(matches).set({ status: "finished", finishedAt: new Date() }).where(eq(matches.id, matchId)),
  ];
  await db.batch(queries as [BatchItem<"pg">, ...BatchItem<"pg">[]]);
}

/** Le meneur abandonne (supprime) une partie en cours. */
export async function abandonWolf(matchId: string, requesterId: string): Promise<Result<{ groupId: string }>> {
  const row = await loadRow(matchId, requesterId);
  if (!row) return fail("Partie introuvable.");
  if (row.state.hostId !== requesterId) return fail("Seul le meneur peut abandonner la partie.");
  if (row.match.status !== "in_progress") return fail("Cette partie est terminée.");
  await db.delete(matches).where(eq(matches.id, matchId));
  return ok({ groupId: row.match.groupId });
}
