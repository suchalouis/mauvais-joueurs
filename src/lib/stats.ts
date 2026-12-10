/**
 * Saisons et badges : requêtes qui alimentent les fonctions pures de seasons.ts, badges.ts et leaderboard.ts.
 * Comme les autres fichiers de lib/, chaque fonction reçoit le joueur qui agit et vérifie son appartenance au groupe.
 */
import { and, eq, inArray, ne, sql } from "drizzle-orm";
import { db } from "@/db";
import { groupMembers, matchPlayers, matches, players } from "@/db/schema";
import { getGroupDetail } from "./groups";
import { buildLeaderboard, type LeaderboardEntry, type LeaderboardMember } from "./leaderboard";
import { computeBadges, type PlayedMatch } from "./badges";
import { computePlayerStats, type MatchRow } from "./player-stats";
import { compareSeasonsDesc, isPastSeason, seasonKeyOf, seasonKeySql } from "./seasons";

/** Parties minimum dans la saison pour pouvoir en être champion (évite un titre gagné sur une seule partie). */
export const MIN_SEASON_GAMES = 3;

const SEASON_COLUMN = seasonKeySql('"matches"."finished_at"');

/** Saisons d'un groupe qui ont au moins une partie terminée, plus la saison en cours. Du plus récent au plus ancien. */
export async function getGroupSeasons(groupId: string, requesterId: string): Promise<string[] | null> {
  if (!(await getGroupDetail(groupId, requesterId))) return null;
  const rows = await db
    .selectDistinct({ season: sql<string>`${sql.raw(SEASON_COLUMN)}` })
    .from(matches)
    .where(and(eq(matches.groupId, groupId), eq(matches.status, "finished")));
  return [...new Set([seasonKeyOf(new Date()), ...rows.map((r) => r.season)])].sort(compareSeasonsDesc);
}

export interface SeasonChampions {
  season: string;
  /** Plusieurs en cas d'égalité parfaite (points et victoires). */
  champions: LeaderboardEntry[];
}

/** Statistiques de chaque saison d'un groupe : { saison → stats par joueur }. */
async function statsBySeason(groupId: string) {
  const rows = await db
    .select({
      season: sql<string>`${sql.raw(SEASON_COLUMN)}`,
      playerId: matchPlayers.playerId,
      played: sql<number>`count(*)::int`,
      won: sql<number>`count(*) filter (where ${matchPlayers.rank} = 1)::int`,
      points: sql<number>`coalesce(sum(${matchPlayers.progressPoints}), 0)::int`,
    })
    .from(matchPlayers)
    .innerJoin(matches, eq(matches.id, matchPlayers.matchId))
    .where(and(eq(matches.groupId, groupId), eq(matches.status, "finished")))
    .groupBy(sql`${sql.raw(SEASON_COLUMN)}`, matchPlayers.playerId);

  const bySeason = new Map<string, typeof rows>();
  for (const r of rows) bySeason.set(r.season, [...(bySeason.get(r.season) ?? []), r]);
  return bySeason;
}

/** Champions des saisons TERMINÉES d'un groupe (la saison en cours n'a pas encore de champion). */
async function pastChampions(groupId: string, members: LeaderboardMember[], now: Date): Promise<SeasonChampions[]> {
  const result: SeasonChampions[] = [];
  for (const [season, stats] of await statsBySeason(groupId)) {
    if (!isPastSeason(season, now)) continue;
    const top = buildLeaderboard(members, stats).filter((e) => e.rank === 1 && e.played >= MIN_SEASON_GAMES);
    if (top.length > 0) result.push({ season, champions: top });
  }
  return result.sort((a, b) => compareSeasonsDesc(a.season, b.season));
}

/** Palmarès d'un groupe : le champion de chaque saison terminée. */
export async function getSeasonChampions(groupId: string, requesterId: string, now = new Date()) {
  const detail = await getGroupDetail(groupId, requesterId);
  if (!detail) return null;
  return pastChampions(groupId, detail.members, now);
}

/** Historique des parties terminées d'un joueur, tous groupes confondus. */
export async function getPlayerHistory(playerId: string): Promise<PlayedMatch[]> {
  const rows = await db
    .select({
      gameSlug: matches.gameSlug,
      finishedAt: matches.finishedAt,
      rank: matchPlayers.rank,
      // Rôle tenu au loup-garou (l'état complet de la partie est stocké côté serveur).
      role: sql<string | null>`(${matches.publicState} -> 'roles' ->> ${matchPlayers.playerId}::text)`,
    })
    .from(matchPlayers)
    .innerJoin(matches, eq(matches.id, matchPlayers.matchId))
    .where(and(eq(matchPlayers.playerId, playerId), eq(matches.status, "finished")));

  return rows.flatMap((r) =>
    r.finishedAt ? [{ gameSlug: r.gameSlug, finishedAt: r.finishedAt, won: r.rank === 1, role: r.role }] : [],
  );
}

/** Saisons terminées remportées par le joueur, dans tous ses groupes. */
export async function getPlayerSeasonTitles(playerId: string, now = new Date()): Promise<string[]> {
  const groupRows = await db.select({ groupId: groupMembers.groupId }).from(groupMembers).where(eq(groupMembers.playerId, playerId));
  const titles: string[] = [];
  for (const { groupId } of groupRows) {
    const detail = await getGroupDetail(groupId, playerId);
    if (!detail) continue;
    for (const s of await pastChampions(groupId, detail.members, now)) {
      if (s.champions.some((c) => c.playerId === playerId)) titles.push(s.season);
    }
  }
  return titles;
}

/** Tous les badges d'un joueur, avec leur état. */
export async function getPlayerBadges(playerId: string) {
  const [history, titles] = await Promise.all([getPlayerHistory(playerId), getPlayerSeasonTitles(playerId)]);
  return { badges: computeBadges(history, titles), seasonTitles: titles };
}

/** Statistiques personnelles : toutes les parties terminées du joueur, avec leurs autres participants. */
export async function getPlayerStats(playerId: string) {
  const mine = await db
    .select({
      matchId: matches.id,
      gameSlug: matches.gameSlug,
      finishedAt: matches.finishedAt,
      rank: matchPlayers.rank,
      points: matchPlayers.progressPoints,
      role: sql<string | null>`(${matches.publicState} -> 'roles' ->> ${matchPlayers.playerId}::text)`,
    })
    .from(matchPlayers)
    .innerJoin(matches, eq(matches.id, matchPlayers.matchId))
    .where(and(eq(matchPlayers.playerId, playerId), eq(matches.status, "finished")));

  const finished = mine.flatMap((r) => (r.finishedAt && r.rank !== null ? [{ ...r, finishedAt: r.finishedAt, rank: r.rank }] : []));
  if (finished.length === 0) return computePlayerStats([]);

  // Les autres participants de ces parties, en une seule requête.
  const others = await db
    .select({ matchId: matchPlayers.matchId, playerId: matchPlayers.playerId, name: players.displayName, rank: matchPlayers.rank })
    .from(matchPlayers)
    .innerJoin(players, eq(players.id, matchPlayers.playerId))
    .where(
      and(
        inArray(matchPlayers.matchId, finished.map((r) => r.matchId)),
        ne(matchPlayers.playerId, playerId),
      ),
    );
  const byMatch = new Map<string, MatchRow["others"]>();
  for (const o of others) {
    if (o.rank === null) continue;
    byMatch.set(o.matchId, [...(byMatch.get(o.matchId) ?? []), { playerId: o.playerId, name: o.name, rank: o.rank }]);
  }

  return computePlayerStats(
    finished.map((r) => ({ ...r, points: r.points ?? 0, others: byMatch.get(r.matchId) ?? [] })),
  );
}
