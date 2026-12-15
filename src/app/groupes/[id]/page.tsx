import Link from "next/link";
import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { getCurrentPlayer } from "@/lib/player";
import { getGroupDetail } from "@/lib/groups";
import { getGroupLeaderboard, getGroupMatches, hasScoreSheet } from "@/lib/matches";
import { GAMES, getGame } from "@/games/catalog";
import { WOLF_SLUG } from "@/lib/wolf";
import { DICE_SLUG } from "@/lib/dice";
import { seasonKeyOf, seasonLabel } from "@/lib/seasons";
import { isUuid, MAX_MEMBERS } from "@/lib/group-input";
import { deleteGroupAction, removeMemberAction } from "../actions";
import { AddGuestForm, ConfirmButton, CopyInviteButton } from "../forms";
import { LiveRefresh } from "./live-refresh";

const smallButton = "rounded-lg border border-current/20 px-2.5 py-1 text-xs hover:bg-current/5";

async function GroupContent({ params }: { params: PageProps<"/groupes/[id]">["params"] }) {
  const { id } = await params;
  if (!isUuid(id)) notFound();

  const player = await getCurrentPlayer();
  if (!player) redirect(`/bienvenue?redirectTo=/groupes/${id}`);

  // Non-membre = groupe « inexistant » : on ne révèle rien.
  const detail = await getGroupDetail(id, player.id);
  if (!detail) notFound();
  const { group, myRole, members } = detail;
  // Le podium est celui de la saison en cours (le classement complet et le palmarès sont sur sa page).
  const season = seasonKeyOf(new Date());
  const [matches, board] = await Promise.all([
    getGroupMatches(group.id, player.id),
    getGroupLeaderboard(group.id, player.id, { season }),
  ]);
  const podium = (board ?? []).filter((e) => e.played > 0).slice(0, 3);
  const isOwner = myRole === "owner";

  return (
    <>
      <LiveRefresh />
      <h1 className="text-2xl font-bold">{group.name}</h1>

      <section className="flex flex-col gap-3 rounded-xl border border-violet-500/40 bg-violet-500/5 p-4">
        <h2 className="font-semibold">Inviter des amis</h2>
        <p className="text-sm opacity-70">
          Ils choisissent « Rejoindre une partie » sur l&apos;accueil et entrent ce code, ou ouvrent le lien :
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <code className="rounded-lg bg-current/10 px-4 py-2 font-mono text-2xl font-bold tracking-[0.3em]">
            {group.inviteCode}
          </code>
          <CopyInviteButton code={group.inviteCode} />
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-semibold">Parties</h2>
        <div className="flex flex-wrap gap-2">
          {GAMES.filter((g) => hasScoreSheet(g.slug) || g.slug === WOLF_SLUG || g.slug === DICE_SLUG).map((g) => (
            <Link
              key={g.slug}
              href={`/groupes/${group.id}/nouvelle-partie/${g.slug}`}
              className="rounded-lg bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-violet-700"
            >
              {g.slug === WOLF_SLUG ? `Jouer au ${g.name.toLowerCase()}` : g.slug === DICE_SLUG ? `Jouer aux ${g.name.toLowerCase()}` : `Nouvelle partie de ${g.name}`}
            </Link>
          ))}
        </div>
        {matches.length > 0 && (
          <ul className="flex flex-col divide-y divide-current/10 rounded-xl border border-current/10">
            {matches.map((m) => (
              <li key={m.id}>
                <Link href={`/parties/${m.id}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-current/5">
                  <span className="min-w-0">
                    <span className="font-medium">{getGame(m.gameSlug)?.name ?? m.gameSlug}</span>
                    <span className="block truncate text-xs opacity-60">{m.playerNames}</span>
                  </span>
                  <span className="shrink-0 text-right text-xs opacity-70">
                    {m.status === "in_progress" ? "En cours" : "Terminée"}
                    <span className="block">{m.createdAt.toLocaleDateString("fr-FR", { day: "numeric", month: "short" })}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-semibold">
            Classement <span className="text-sm font-normal opacity-60">· saison {seasonLabel(season)}</span>
          </h2>
          <Link href={`/groupes/${group.id}/classement`} className="text-sm font-medium underline">
            Voir tout
          </Link>
        </div>
        {podium.length === 0 ? (
          <p className="text-sm opacity-60">Le classement de la saison apparaîtra après la première partie terminée.</p>
        ) : (
          <ol className="flex flex-col divide-y divide-current/10 rounded-xl border border-current/10">
            {podium.map((e) => (
              <li key={e.playerId} className="flex items-center justify-between gap-3 px-4 py-2.5">
                <span className="flex items-center gap-3">
                  <span className="w-6 text-center text-lg">{["🥇", "🥈", "🥉"][e.rank - 1] ?? e.rank}</span>
                  <span className="font-medium">{e.displayName}</span>
                </span>
                <span className="font-mono text-sm font-bold">{e.points} pts</span>
              </li>
            ))}
          </ol>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-semibold">
          Joueurs ({members.length}/{MAX_MEMBERS})
        </h2>
        <ul className="flex flex-col divide-y divide-current/10 rounded-xl border border-current/10">
          {members.map((m) => (
            <li key={m.playerId} className="flex items-center justify-between gap-3 px-4 py-3">
              <span className="flex flex-wrap items-center gap-2">
                <span className="font-medium">{m.displayName}</span>
                {m.playerId === player.id && <span className="text-xs opacity-60">(toi)</span>}
                {m.role === "owner" && (
                  <span className="rounded-full bg-violet-500/15 px-2 py-0.5 text-xs text-violet-700 dark:text-violet-300">
                    Propriétaire
                  </span>
                )}
                {m.isGuest ? (
                  <span className="rounded-full bg-current/10 px-2 py-0.5 text-xs opacity-70">Sans téléphone</span>
                ) : (
                  !m.hasAccount && <span className="rounded-full bg-current/10 px-2 py-0.5 text-xs opacity-70">Sans compte</span>
                )}
              </span>

              {m.role !== "owner" && (isOwner || m.playerId === player.id) && (
                <form action={removeMemberAction}>
                  <input type="hidden" name="groupId" value={group.id} />
                  <input type="hidden" name="playerId" value={m.playerId} />
                  <ConfirmButton
                    className={smallButton}
                    message={
                      m.playerId === player.id
                        ? `Quitter le groupe « ${group.name} » ?`
                        : `Retirer ${m.displayName} du groupe ?`
                    }
                  >
                    {m.playerId === player.id ? "Quitter" : "Retirer"}
                  </ConfirmButton>
                </form>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section className="flex flex-col gap-3 rounded-xl border border-current/10 p-4">
        <h2 className="font-semibold">Ajouter un joueur sans téléphone</h2>
        <p className="text-sm opacity-70">
          Pour un ami qui n&apos;a pas son téléphone : il apparaîtra dans les feuilles de score (tarot, Skull King),
          mais ne pourra pas jouer au loup-garou ni aux dés. Avec son téléphone, il rejoint plutôt avec le code, même sans compte.
        </p>
        <AddGuestForm groupId={group.id} />
      </section>

      {isOwner && (
        <form action={deleteGroupAction} className="mt-4 self-start">
          <input type="hidden" name="groupId" value={group.id} />
          <ConfirmButton
            className="rounded-lg border border-red-500/40 px-3 py-2 text-sm text-red-600 hover:bg-red-500/10 dark:text-red-400"
            message={`Supprimer définitivement « ${group.name} » et tout son historique ?`}
          >
            Supprimer le groupe
          </ConfirmButton>
        </form>
      )}
    </>
  );
}

export default function GroupPage({ params }: PageProps<"/groupes/[id]">) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-10">
      <Link href="/groupes" className="text-sm opacity-70 hover:underline">← Mes groupes</Link>
      <Suspense fallback={<div className="h-64 animate-pulse rounded-xl bg-current/5" />}>
        <GroupContent params={params} />
      </Suspense>
    </main>
  );
}
