/**
 * Parties de dés menteurs en « mode jeu » : l'état complet (avec les dés de chacun) vit dans
 * `matches.public_state` et n'est jamais renvoyé tel quel, seulement `viewFor`.
 * Même principe que le loup-garou : verrou optimiste sur `version`, action rejouée en cas de conflit.
 */
import { and, eq, inArray, sql } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import { db } from "@/db";
import { groupMembers, matchPlayers, matches, players } from "@/db/schema";
import { getGame } from "@/games/catalog";
import {
  act,
  createGame,
  finalRanking,
  kick,
  viewFor,
  type Action,
  type DiceState,
  type DiceView,
  type EngineResult,
} from "@/games/des-menteurs/engine";
import { progressPointsFor } from "./progression";
import { getRole, type Result } from "./groups";

const ok = <T>(value: T): Result<T> => ({ ok: true, value });
const fail = (error: string): Result<never> => ({ ok: false, error });

export const DICE_SLUG = "des-menteurs";

export async function createDiceMatch(groupId: string, requesterId: string, playerIds: string[]): Promise<Result<{ id: string }>> {
  if (!(await getRole(groupId, requesterId))) return fail("Tu ne fais pas partie de ce groupe.");

  const game = getGame(DICE_SLUG)!;
  const ids = [...new Set(playerIds)];
  if (ids.length < game.minPlayers || ids.length > game.maxPlayers) {
    return fail(`Les dés menteurs se jouent de ${game.minPlayers} à ${game.maxPlayers} joueurs.`);
  }

  // Les dés sont secrets : chacun joue sur son téléphone (avec un compte ou en invité), et doit être membre du groupe.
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
  });

  const id = crypto.randomUUID();
  await db.batch([
    db.insert(matches).values({ id, groupId, gameSlug: DICE_SLUG, mode: "play", status: "in_progress", settings: {}, publicState: state }),
    db.insert(matchPlayers).values(ids.map((playerId, seat) => ({ matchId: id, playerId, seat }))),
  ]);
  return ok({ id });
}

export type DiceMatchInfo = { view: DiceView; groupId: string; groupName: string };

async function loadRow(matchId: string, requesterId: string) {
  const match = await db.query.matches.findFirst({ where: eq(matches.id, matchId) });
  if (!match || match.mode !== "play" || match.gameSlug !== DICE_SLUG || !match.publicState) return null;
  if (!(await getRole(match.groupId, requesterId))) return null;
  return { match, state: match.publicState as DiceState };
}

export async function getDiceView(matchId: string, requesterId: string): Promise<DiceMatchInfo | null> {
  const row = await loadRow(matchId, requesterId);
  if (!row) return null;
  const group = await db.query.groups.findFirst({ where: (g, { eq }) => eq(g.id, row.match.groupId) });
  return { view: viewFor(row.state, requesterId), groupId: row.match.groupId, groupName: group?.name ?? "" };
}

/** Sondage : la vue seulement si elle a changé depuis `knownVersion`. */
export async function pollDiceView(matchId: string, requesterId: string, knownVersion: number) {
  const row = await loadRow(matchId, requesterId);
  if (!row) return null;
  if (row.state.version === knownVersion) return { unchanged: true as const };
  return { unchanged: false as const, view: viewFor(row.state, requesterId) };
}

const MAX_ATTEMPTS = 6;

async function mutate(matchId: string, requesterId: string, step: (state: DiceState) => EngineResult): Promise<Result<DiceView>> {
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
    // Quelqu'un a joué entre-temps : on relit et on rejoue.
  }
  return fail("Beaucoup d'actions en même temps, réessaie.");
}

export const diceAct = (matchId: string, requesterId: string, action: Action) =>
  mutate(matchId, requesterId, (s) => act(s, requesterId, action));

export const diceKick = (matchId: string, requesterId: string) => mutate(matchId, requesterId, (s) => kick(s, requesterId));

/** Fin de partie : classement par ordre d'élimination, points de progression selon le rang. Idempotent. */
async function finalize(matchId: string, state: DiceState) {
  const n = state.order.length;
  const weight = getGame(DICE_SLUG)?.weight ?? 1;
  const ranks = finalRanking(state);

  const queries: BatchItem<"pg">[] = [
    ...state.order.map((playerId) =>
      db
        .update(matchPlayers)
        .set({ finalScore: state.dice[playerId], rank: ranks[playerId], progressPoints: progressPointsFor(ranks[playerId], n, weight) })
        .where(and(eq(matchPlayers.matchId, matchId), eq(matchPlayers.playerId, playerId))),
    ),
    db.update(matches).set({ status: "finished", finishedAt: new Date() }).where(eq(matches.id, matchId)),
  ];
  await db.batch(queries as [BatchItem<"pg">, ...BatchItem<"pg">[]]);
}

/** Le meneur abandonne (supprime) une partie en cours. */
export async function abandonDice(matchId: string, requesterId: string): Promise<Result<{ groupId: string }>> {
  const row = await loadRow(matchId, requesterId);
  if (!row) return fail("Partie introuvable.");
  if (row.state.hostId !== requesterId) return fail("Seul le meneur peut abandonner la partie.");
  if (row.match.status !== "in_progress") return fail("Cette partie est terminée.");
  await db.delete(matches).where(eq(matches.id, matchId));
  return ok({ groupId: row.match.groupId });
}
