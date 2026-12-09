/**
 * Parties en mode « suivi des points ». Comme groups.ts : aucune notion de session,
 * chaque fonction reçoit le joueur qui agit et vérifie qu'il appartient au groupe.
 */
import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import { db } from "@/db";
import { groupMembers, matchPlayers, matches, players, rounds } from "@/db/schema";
import { getGame } from "@/games/catalog";
import { buildTarotInput, tarotValuesFromRecord, type StoredTarotInput } from "@/games/tarot/form";
import { buildSkullKingInput } from "@/games/skull-king/form";
import type { SkullKingRoundInput } from "@/games/skull-king/scoring";
import { totalScores } from "@/games/tarot/scoring";
import { rankPlayers } from "./progression";
import { getGroupDetail, getRole, type Result } from "./groups";
import { buildLeaderboard } from "./leaderboard";
import { seasonKeySql } from "./seasons";

const ok = <T>(value: T): Result<T> => ({ ok: true, value });
const fail = (error: string): Result<never> => ({ ok: false, error });

/** Jeux dont la feuille de score est implémentée. */
export const SCORE_SHEET_GAMES = ["tarot", "skull-king"] as const;

/** Saisie d'une manche telle qu'elle est stockée en base, selon le jeu. */
export type StoredRoundInput = StoredTarotInput | SkullKingRoundInput;

/** Valeurs brutes d'un formulaire de manche (champs → chaînes). */
export type RoundValues = Record<string, string>;
export const hasScoreSheet = (slug: string) => (SCORE_SHEET_GAMES as readonly string[]).includes(slug);

function isUniqueViolation(err: unknown): boolean {
  const e = err as { code?: string; cause?: { code?: string } };
  return e?.code === "23505" || e?.cause?.code === "23505";
}

export async function createMatch(
  groupId: string,
  requesterId: string,
  gameSlug: string,
  playerIds: string[],
): Promise<Result<{ id: string }>> {
  if (!(await getRole(groupId, requesterId))) return fail("Tu ne fais pas partie de ce groupe.");

  const game = getGame(gameSlug);
  if (!game || !hasScoreSheet(gameSlug)) return fail("Le suivi des points n'existe pas encore pour ce jeu.");

  const ids = [...new Set(playerIds)];
  if (ids.length < game.minPlayers || ids.length > game.maxPlayers) {
    return fail(`${game.name} se joue de ${game.minPlayers} à ${game.maxPlayers} joueurs.`);
  }

  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(groupMembers)
    .where(and(eq(groupMembers.groupId, groupId), inArray(groupMembers.playerId, ids)));
  if (row.n !== ids.length) return fail("Tous les joueurs doivent faire partie du groupe.");

  const id = crypto.randomUUID();
  await db.batch([
    db.insert(matches).values({ id, groupId, gameSlug, mode: "score", status: "in_progress" }),
    db.insert(matchPlayers).values(ids.map((playerId, seat) => ({ matchId: id, playerId, seat }))),
  ]);
  return ok({ id });
}

/** Partie + joueurs + donnes, réservée aux membres du groupe (null sinon). */
export async function getMatch(matchId: string, requesterId: string) {
  const match = await db.query.matches.findFirst({ where: eq(matches.id, matchId) });
  if (!match || !(await getRole(match.groupId, requesterId))) return null;

  const [playerRows, roundRows, group] = await Promise.all([
    db
      .select({
        playerId: players.id,
        displayName: players.displayName,
        authUserId: players.authUserId,
        seat: matchPlayers.seat,
        finalScore: matchPlayers.finalScore,
        rank: matchPlayers.rank,
        progressPoints: matchPlayers.progressPoints,
      })
      .from(matchPlayers)
      .innerJoin(players, eq(players.id, matchPlayers.playerId))
      .where(eq(matchPlayers.matchId, matchId))
      .orderBy(asc(matchPlayers.seat)),
    db.select().from(rounds).where(eq(rounds.matchId, matchId)).orderBy(asc(rounds.number)),
    db.query.groups.findFirst({ where: (g, { eq }) => eq(g.id, match.groupId) }),
  ]);

  return {
    match,
    groupName: group?.name ?? "",
    players: playerRows.map((p) => ({ ...p, isGuest: p.authUserId === null })),
    rounds: roundRows.map((r) => ({
      id: r.id,
      number: r.number,
      input: r.input as StoredRoundInput,
      scores: r.scores,
    })),
    totals: totalScores(roundRows.map((r) => r.scores)),
  };
}

type Loaded = NonNullable<Awaited<ReturnType<typeof getMatch>>>;

async function loadEditable(matchId: string, requesterId: string): Promise<Result<Loaded>> {
  const data = await getMatch(matchId, requesterId);
  if (!data) return fail("Partie introuvable.");
  if (data.match.status !== "in_progress") return fail("Cette partie est terminée.");
  return ok(data);
}

/**
 * Valide la saisie et calcule les points de la manche `roundNumber`.
 * Le numéro compte pour le Skull King (nombre de cartes = numéro de manche).
 */
function score(
  data: Loaded,
  values: RoundValues,
  roundNumber: number,
): Result<{ input: StoredRoundInput; scores: Record<string, number> }> {
  const playerIds = data.players.map((p) => p.playerId);

  switch (data.match.gameSlug) {
    case "tarot": {
      const built = buildTarotInput(tarotValuesFromRecord(values), playerIds);
      return built.ok ? ok({ input: built.input, scores: built.result.scores }) : fail(built.error);
    }
    case "skull-king": {
      const built = buildSkullKingInput(values, playerIds, roundNumber);
      return built.ok ? ok({ input: built.input, scores: built.result.scores }) : fail(built.error);
    }
    default:
      return fail("Jeu non géré.");
  }
}

export async function addRound(matchId: string, requesterId: string, values: RoundValues): Promise<Result<null>> {
  const loaded = await loadEditable(matchId, requesterId);
  if (!loaded.ok) return loaded;
  const { match, rounds: existing } = loaded.value;

  const maxRounds = getGame(match.gameSlug)?.maxRounds;
  let number = existing.length ? existing[existing.length - 1].number + 1 : 1;

  // Deux saisies simultanées visent le même numéro : l'index unique en refuse une, on retente
  // avec le numéro suivant (et on recalcule, car les points peuvent dépendre du numéro).
  for (let attempt = 0; attempt < 3; attempt++, number++) {
    if (maxRounds && number > maxRounds) return fail(`Les ${maxRounds} manches sont déjà jouées.`);
    const built = score(loaded.value, values, number);
    if (!built.ok) return built;
    try {
      await db.insert(rounds).values({ matchId, number, input: built.value.input, scores: built.value.scores });
      return ok(null);
    } catch (err) {
      if (!isUniqueViolation(err)) throw err;
    }
  }
  return fail("Impossible d'enregistrer la manche, réessaie.");
}

export async function updateRound(
  matchId: string,
  roundId: string,
  requesterId: string,
  values: RoundValues,
): Promise<Result<null>> {
  const loaded = await loadEditable(matchId, requesterId);
  if (!loaded.ok) return loaded;
  const round = loaded.value.rounds.find((r) => r.id === roundId);
  if (!round) return fail("Manche introuvable.");

  const built = score(loaded.value, values, round.number);
  if (!built.ok) return built;

  await db
    .update(rounds)
    .set({ input: built.value.input, scores: built.value.scores })
    .where(and(eq(rounds.id, roundId), eq(rounds.matchId, matchId)));
  return ok(null);
}

/** Annule la dernière donne saisie. */
export async function deleteLastRound(matchId: string, requesterId: string): Promise<Result<null>> {
  const loaded = await loadEditable(matchId, requesterId);
  if (!loaded.ok) return loaded;
  const last = loaded.value.rounds[loaded.value.rounds.length - 1];
  if (!last) return fail("Aucune donne à annuler.");

  await db.delete(rounds).where(and(eq(rounds.id, last.id), eq(rounds.matchId, matchId)));
  return ok(null);
}

/** Termine la partie : fige les scores, le classement et les points de progression. */
export async function finishMatch(matchId: string, requesterId: string): Promise<Result<null>> {
  const loaded = await loadEditable(matchId, requesterId);
  if (!loaded.ok) return loaded;
  const { match, players: matchPlayersList, rounds: roundList, totals } = loaded.value;
  if (roundList.length === 0) return fail("Saisis au moins une donne avant de terminer.");

  const weight = getGame(match.gameSlug)?.weight ?? 1;
  const ranked = rankPlayers(
    matchPlayersList.map((p) => ({ playerId: p.playerId, score: totals[p.playerId] ?? 0 })),
    weight,
  );

  // Une seule transaction : classement de chaque joueur + passage en « terminée ».
  const queries: BatchItem<"pg">[] = [
    ...ranked.map((r) =>
      db
        .update(matchPlayers)
        .set({ finalScore: r.score, rank: r.rank, progressPoints: r.progressPoints })
        .where(and(eq(matchPlayers.matchId, matchId), eq(matchPlayers.playerId, r.playerId))),
    ),
    db.update(matches).set({ status: "finished", finishedAt: new Date() }).where(eq(matches.id, matchId)),
  ];
  await db.batch(queries as [BatchItem<"pg">, ...BatchItem<"pg">[]]);
  return ok(null);
}

/** Abandonne (supprime) une partie encore en cours. */
export async function deleteMatch(matchId: string, requesterId: string): Promise<Result<{ groupId: string }>> {
  const loaded = await loadEditable(matchId, requesterId);
  if (!loaded.ok) return loaded;
  await db.delete(matches).where(eq(matches.id, matchId));
  return ok({ groupId: loaded.value.match.groupId });
}

/** Parties récentes d'un groupe (réservé aux membres). */
export async function getGroupMatches(groupId: string, requesterId: string, limit = 10) {
  if (!(await getRole(groupId, requesterId))) return [];
  return db
    .select({
      id: matches.id,
      gameSlug: matches.gameSlug,
      status: matches.status,
      createdAt: matches.createdAt,
      // `"matches"."id"` écrit en dur : sur une requête à une seule table, Drizzle omettrait le
      // préfixe et `id` désignerait alors players.id dans la sous-requête.
      playerNames: sql<string>`(select string_agg(p.display_name, ', ' order by mp.seat) from match_players mp join players p on p.id = mp.player_id where mp.match_id = "matches"."id")`,
    })
    .from(matches)
    .where(eq(matches.groupId, groupId))
    .orderBy(desc(matches.createdAt))
    .limit(limit);
}

/**
 * Classement d'un groupe sur ses parties terminées : tous jeux et toutes saisons, ou filtré par
 * `gameSlug` et/ou `season` (clé « 2026-T4 », voir seasons.ts). Réservé aux membres : null sinon.
 */
export async function getGroupLeaderboard(
  groupId: string,
  requesterId: string,
  opts: { gameSlug?: string; season?: string } = {},
) {
  const detail = await getGroupDetail(groupId, requesterId);
  if (!detail) return null;
  return buildLeaderboard(detail.members, await getSeasonStats(groupId, opts));
}

/** Statistiques par joueur des parties terminées d'un groupe (jeu et/ou saison optionnels). */
export async function getSeasonStats(groupId: string, opts: { gameSlug?: string; season?: string } = {}) {
  return db
    .select({
      playerId: matchPlayers.playerId,
      played: sql<number>`count(*)::int`,
      won: sql<number>`count(*) filter (where ${matchPlayers.rank} = 1)::int`,
      points: sql<number>`coalesce(sum(${matchPlayers.progressPoints}), 0)::int`,
    })
    .from(matchPlayers)
    .innerJoin(matches, eq(matches.id, matchPlayers.matchId))
    .where(
      and(
        eq(matches.groupId, groupId),
        eq(matches.status, "finished"),
        opts.gameSlug ? eq(matches.gameSlug, opts.gameSlug) : undefined,
        opts.season ? sql`${sql.raw(seasonKeySql('"matches"."finished_at"'))} = ${opts.season}` : undefined,
      ),
    )
    .groupBy(matchPlayers.playerId);
}

/** Progression d'un joueur par jeu (parties terminées uniquement). */
export async function getPlayerProgress(playerId: string) {
  return db
    .select({
      gameSlug: matches.gameSlug,
      played: sql<number>`count(*)::int`,
      won: sql<number>`count(*) filter (where ${matchPlayers.rank} = 1)::int`,
      points: sql<number>`coalesce(sum(${matchPlayers.progressPoints}), 0)::int`,
    })
    .from(matchPlayers)
    .innerJoin(matches, eq(matches.id, matchPlayers.matchId))
    .where(and(eq(matchPlayers.playerId, playerId), eq(matches.status, "finished")))
    .groupBy(matches.gameSlug);
}
