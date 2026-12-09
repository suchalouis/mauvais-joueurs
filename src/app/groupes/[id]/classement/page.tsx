import Link from "next/link";
import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { getCurrentPlayer } from "@/lib/player";
import { getGroupDetail } from "@/lib/groups";
import { getGroupLeaderboard } from "@/lib/matches";
import { MIN_SEASON_GAMES, getGroupSeasons, getSeasonChampions } from "@/lib/stats";
import { isSeasonKey, seasonKeyOf, seasonLabel, seasonPeriod } from "@/lib/seasons";
import { isUuid } from "@/lib/group-input";

const MEDALS: Record<number, string> = { 1: "🥇", 2: "🥈", 3: "🥉" };
const ALL_TIME = "tout";

type Props = PageProps<"/groupes/[id]/classement">;

async function Content({ params, searchParams }: { params: Props["params"]; searchParams: Props["searchParams"] }) {
  const { id } = await params;
  if (!isUuid(id)) notFound();

  const player = await getCurrentPlayer();
  if (!player) redirect(`/auth/sign-in?redirectTo=/groupes/${id}/classement`);

  const current = seasonKeyOf(new Date());
  const { saison } = await searchParams;
  // Par défaut : la saison en cours. Une valeur inconnue retombe sur la saison en cours.
  const choice = saison === ALL_TIME ? ALL_TIME : isSeasonKey(saison) ? saison : current;

  const [detail, board, seasons, champions] = await Promise.all([
    getGroupDetail(id, player.id),
    getGroupLeaderboard(id, player.id, choice === ALL_TIME ? {} : { season: choice }),
    getGroupSeasons(id, player.id),
    getSeasonChampions(id, player.id),
  ]);
  if (!detail || !board || !seasons) notFound();

  // Une saison choisie à la main dans l'adresse reste affichable même sans partie.
  const tabs = seasons.includes(choice) || choice === ALL_TIME ? seasons : [choice, ...seasons];
  const hasGames = board.some((e) => e.played > 0);
  const isCurrent = choice === current;

  const tab = (key: string, label: string) => (
    <Link
      key={key}
      href={`/groupes/${id}/classement?saison=${key}`}
      aria-current={choice === key ? "page" : undefined}
      className={`shrink-0 rounded-full px-3.5 py-1.5 text-sm font-medium transition ${choice === key ? "bg-violet-600 text-white" : "border border-current/15 hover:bg-current/5"}`}
    >
      {label}
    </Link>
  );

  return (
    <>
      <div className="flex flex-col gap-1">
        <Link href={`/groupes/${id}`} className="text-sm opacity-70 hover:underline">← {detail.group.name}</Link>
        <h1 className="text-2xl font-bold">Classement</h1>
        <p className="text-sm opacity-70">
          {choice === ALL_TIME
            ? "Points de progression sur toutes les parties terminées, toutes saisons confondues."
            : `Saison ${seasonLabel(choice)} (${seasonPeriod(choice)})${isCurrent ? ", en cours" : ""}. Le classement repart à zéro à chaque trimestre.`}
        </p>
      </div>

      <nav aria-label="Saison" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        {tabs.map((s) => tab(s, s === current ? `${seasonLabel(s)} (en cours)` : seasonLabel(s)))}
        {tab(ALL_TIME, "Toujours")}
      </nav>

      {!hasGames && (
        <p className="rounded-xl border border-dashed border-current/20 p-6 text-center opacity-60">
          {choice === ALL_TIME
            ? "Aucune partie terminée pour l'instant. Le classement apparaîtra après la première."
            : "Aucune partie terminée cette saison. Le classement apparaîtra après la première."}
        </p>
      )}

      <div className="overflow-x-auto rounded-xl border border-current/10">
        <table className="w-full min-w-max text-sm">
          <thead>
            <tr className="border-b border-current/10 text-left">
              <th className="px-3 py-2 font-medium opacity-60">#</th>
              <th className="px-3 py-2 font-medium opacity-60">Joueur</th>
              <th className="px-3 py-2 text-right font-medium opacity-60">Points</th>
              <th className="px-3 py-2 text-right font-medium opacity-60">Parties</th>
              <th className="px-3 py-2 text-right font-medium opacity-60">Victoires</th>
              <th className="px-3 py-2 text-right font-medium opacity-60">% vict.</th>
            </tr>
          </thead>
          <tbody>
            {board.map((e) => (
              <tr
                key={e.playerId}
                className={`border-b border-current/5 ${e.playerId === player.id ? "bg-violet-500/10" : ""}`}
              >
                <td className="px-3 py-2.5 text-center text-base">{hasGames ? (MEDALS[e.rank] ?? e.rank) : "–"}</td>
                <td className="px-3 py-2.5 font-medium">
                  {e.displayName}
                  {e.playerId === player.id && <span className="ml-1.5 text-xs font-normal opacity-60">(toi)</span>}
                  {e.isGuest && <span className="ml-1.5 rounded-full bg-current/10 px-2 py-0.5 text-xs font-normal opacity-70">Invité</span>}
                </td>
                <td className="px-3 py-2.5 text-right font-mono font-bold">{e.points}</td>
                <td className="px-3 py-2.5 text-right font-mono">{e.played}</td>
                <td className="px-3 py-2.5 text-right font-mono">{e.won}</td>
                <td className="px-3 py-2.5 text-right font-mono">{e.played ? `${e.winRate} %` : "–"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="text-xs opacity-60">
        Le vainqueur d&apos;une partie gagne 100 × le poids du jeu (×3 au tarot) ; chaque participant reçoit au moins 10 × ce poids.
      </p>

      <section className="flex flex-col gap-3">
        <h2 className="font-semibold">👑 Palmarès</h2>
        {champions && champions.length > 0 ? (
          <ul className="flex flex-col divide-y divide-current/10 rounded-xl border border-current/10">
            {champions.map((s) => (
              <li key={s.season} className="flex items-center justify-between gap-3 px-4 py-3">
                <span>
                  <span className="font-medium">Saison {seasonLabel(s.season)}</span>
                  <span className="block text-xs opacity-60">{seasonPeriod(s.season)}</span>
                </span>
                <span className="text-right">
                  <span className="font-semibold">{s.champions.map((c) => c.displayName).join(" et ")}</span>
                  <span className="block text-xs opacity-60">
                    {s.champions[0].points} pts · {s.champions[0].won} victoire{s.champions[0].won > 1 ? "s" : ""}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-xl border border-dashed border-current/20 p-4 text-sm opacity-60">
            Pas encore de champion : le titre est décerné à la fin de chaque trimestre.
          </p>
        )}
        <p className="text-xs opacity-60">
          Pour être champion, il faut terminer la saison en tête avec au moins {MIN_SEASON_GAMES} parties jouées.
        </p>
      </section>
    </>
  );
}

export default function LeaderboardPage({ params, searchParams }: Props) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-10">
      <Suspense fallback={<div className="h-64 animate-pulse rounded-xl bg-current/5" />}>
        <Content params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
