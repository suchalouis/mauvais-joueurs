import Link from "next/link";
import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { getCurrentPlayer } from "@/lib/player";
import { getGroupDetail } from "@/lib/groups";
import { getGroupLeaderboard } from "@/lib/matches";
import { isUuid } from "@/lib/group-input";

const MEDALS: Record<number, string> = { 1: "🥇", 2: "🥈", 3: "🥉" };

async function Content({ params }: { params: PageProps<"/groupes/[id]/classement">["params"] }) {
  const { id } = await params;
  if (!isUuid(id)) notFound();

  const player = await getCurrentPlayer();
  if (!player) redirect(`/auth/sign-in?redirectTo=/groupes/${id}/classement`);

  const [detail, board] = await Promise.all([getGroupDetail(id, player.id), getGroupLeaderboard(id, player.id)]);
  if (!detail || !board) notFound();

  const hasGames = board.some((e) => e.played > 0);

  return (
    <>
      <div className="flex flex-col gap-1">
        <Link href={`/groupes/${id}`} className="text-sm opacity-70 hover:underline">← {detail.group.name}</Link>
        <h1 className="text-2xl font-bold">Classement</h1>
        <p className="text-sm opacity-70">Points de progression sur les parties terminées, tous jeux confondus.</p>
      </div>

      {!hasGames && (
        <p className="rounded-xl border border-dashed border-current/20 p-6 text-center opacity-60">
          Aucune partie terminée pour l&apos;instant. Le classement apparaîtra après la première.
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
    </>
  );
}

export default function LeaderboardPage({ params }: PageProps<"/groupes/[id]/classement">) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-10">
      <Suspense fallback={<div className="h-64 animate-pulse rounded-xl bg-current/5" />}>
        <Content params={params} />
      </Suspense>
    </main>
  );
}
