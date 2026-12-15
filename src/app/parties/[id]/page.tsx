import Link from "next/link";
import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { getCurrentPlayer } from "@/lib/player";
import { getMatch } from "@/lib/matches";
import { getWolfView } from "@/lib/wolf";
import { DICE_SLUG, getDiceView } from "@/lib/dice";
import { isUuid } from "@/lib/group-input";
import { getGame } from "@/games/catalog";
import { inputToValues, type StoredTarotInput } from "@/games/tarot/form";
import { summarizeRound } from "@/games/tarot/labels";
import { inputToSkullKingValues, summarizeSkullKingRound } from "@/games/skull-king/form";
import type { SkullKingRoundInput } from "@/games/skull-king/scoring";
import { ConfirmButton } from "../../groupes/forms";
import { deleteLastRoundAction, deleteMatchAction, finishMatchAction } from "../actions";
import { RoundForm } from "./round-form";
import { SkullKingForm } from "./skull-king-form";
import { WolfGame } from "./wolf-game";
import { DiceGame } from "./dice-game";
import { ScoreChart, playerColor } from "./score-chart";
import { tableTurn } from "@/lib/seating";
import { TableView } from "../table-view";

type Params = PageProps<"/parties/[id]">["params"];
type SearchParams = PageProps<"/parties/[id]">["searchParams"];

const fmt = (n: number) => (n > 0 ? `+${n}` : String(n));
const tone = (n: number) => (n > 0 ? "text-emerald-600 dark:text-emerald-400" : n < 0 ? "text-red-600 dark:text-red-400" : "");
const secondaryButton = "rounded-lg border border-current/20 px-3 py-2 text-sm font-medium hover:bg-current/5";

async function MatchContent({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  const { id } = await params;
  if (!isUuid(id)) notFound();

  const player = await getCurrentPlayer();
  if (!player) redirect(`/auth/sign-in?redirectTo=/parties/${id}`);

  const data = await getMatch(id, player.id);
  if (!data) notFound();

  // Mode jeu (loup-garou) : écran dédié, chaque joueur reçoit sa propre vue.
  if (data.match.mode === "play" && data.match.gameSlug === DICE_SLUG) {
    const info = await getDiceView(id, player.id);
    if (!info) notFound();
    return <DiceGame matchId={id} initial={info.view} groupId={info.groupId} groupName={info.groupName} />;
  }
  if (data.match.mode === "play") {
    const info = await getWolfView(id, player.id);
    if (!info) notFound();
    return <WolfGame matchId={id} initial={info.view} groupId={info.groupId} groupName={info.groupName} />;
  }
  const { match, groupName, players, rounds, totals } = data;
  const game = getGame(match.gameSlug);
  const inProgress = match.status === "in_progress";
  const isSkullKing = match.gameSlug === "skull-king";
  const unit = isSkullKing ? "manche" : "donne";
  const maxRounds = game?.maxRounds;
  const allPlayed = !!maxRounds && rounds.length >= maxRounds;
  const nameOf = (pid: string) => players.find((p) => p.playerId === pid)?.displayName ?? "?";

  const { donne } = await searchParams;
  const editing = inProgress && typeof donne === "string" ? rounds.find((r) => r.id === donne) : undefined;

  // Plan de table : le donneur tourne à chaque manche, dans le sens de jeu du jeu.
  const direction = game?.playDirection;
  const turnRound = editing?.number ?? rounds.length + 1;
  const showTable = inProgress && !!direction && players.length >= 2 && (!!editing || !allPlayed);
  const turn = showTable ? tableTurn(players.map((p) => ({ id: p.playerId, name: p.displayName })), turnRound, direction) : null;

  const ranking = !inProgress ? [...players].sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99)) : [];

  return (
    <>
      <div className="flex flex-col gap-1">
        <Link href={`/groupes/${match.groupId}`} className="text-sm opacity-70 hover:underline">← {groupName}</Link>
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-bold">{game?.name ?? match.gameSlug}</h1>
          <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${inProgress ? "bg-amber-500/15 text-amber-700 dark:text-amber-300" : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"}`}>
            {inProgress ? "En cours" : "Terminée"}
          </span>
        </div>
      </div>

      {!inProgress && (
        <section className="flex flex-col gap-3 rounded-xl border border-current/10 p-4">
          <h2 className="font-semibold">Classement final</h2>
          <ol className="flex flex-col divide-y divide-current/10">
            {ranking.map((p) => (
              <li key={p.playerId} className="flex items-center justify-between gap-3 py-2">
                <span className="flex items-center gap-3">
                  <span className="w-6 text-center text-lg font-bold">{p.rank === 1 ? "🏆" : p.rank}</span>
                  <span className="font-medium">{p.displayName}</span>
                </span>
                <span className="flex items-center gap-4 text-sm">
                  <span className={`font-mono font-semibold ${tone(p.finalScore ?? 0)}`}>{fmt(p.finalScore ?? 0)}</span>
                  <span className="rounded-full bg-violet-500/15 px-2 py-0.5 text-violet-700 dark:text-violet-300">
                    +{p.progressPoints} pts
                  </span>
                </span>
              </li>
            ))}
          </ol>
        </section>
      )}

      {turn && (
        <section className="flex flex-col gap-3 rounded-xl border border-current/10 p-4" aria-label="Plan de table">
          <h2 className="font-semibold">
            {unit === "manche" ? "Manche" : "Donne"} {turnRound} : <span className="text-violet-600 dark:text-violet-300">{turn.dealer.name}</span> distribue
          </h2>
          <p className="text-sm opacity-70">
            {turn.leader.name} commence ({direction === "counterclockwise" ? "à droite du donneur" : "à gauche du donneur"}).
          </p>
          <TableView
            players={players.map((p) => ({ id: p.playerId, name: p.displayName }))}
            dealerId={turn.dealer.id}
            leaderId={turn.leader.id}
            meId={player.id}
          />
        </section>
      )}

      <section aria-label="Tableau des scores" className="overflow-x-auto rounded-xl border border-current/10">
        <table className="w-full min-w-max text-sm">
          <thead>
            <tr className="border-b border-current/10 text-left">
              <th className="px-3 py-2 font-medium opacity-60">#</th>
              {players.map((p) => (
                <th key={p.playerId} className="px-3 py-2 text-right font-semibold">
                  <span className="mr-1.5 inline-block size-2.5 rounded-full align-middle" style={{ background: playerColor(p.seat) }} />
                  {p.displayName}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rounds.length === 0 && (
              <tr>
                <td colSpan={players.length + 1} className="px-3 py-6 text-center opacity-60">
                  Aucune {unit} pour l&apos;instant.
                </td>
              </tr>
            )}
            {rounds.map((r) => (
              <tr key={r.id} className="border-b border-current/5">
                <td className="px-3 py-2 opacity-60">{r.number}</td>
                {players.map((p) => (
                  <td key={p.playerId} className={`px-3 py-2 text-right font-mono ${tone(r.scores[p.playerId] ?? 0)}`}>
                    {fmt(r.scores[p.playerId] ?? 0)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
          {rounds.length > 0 && (
            <tfoot>
              <tr className="bg-current/5 font-bold">
                <td className="px-3 py-2.5">Total</td>
                {players.map((p) => (
                  <td key={p.playerId} className={`px-3 py-2.5 text-right font-mono ${tone(totals[p.playerId] ?? 0)}`}>
                    {fmt(totals[p.playerId] ?? 0)}
                  </td>
                ))}
              </tr>
            </tfoot>
          )}
        </table>
      </section>

      <ScoreChart
        players={players.map((p) => ({ playerId: p.playerId, name: p.displayName, seat: p.seat }))}
        rounds={rounds}
      />

      {inProgress && isSkullKing && (editing || !allPlayed) && (
        <SkullKingForm
          key={editing?.id ?? `new-${rounds.length}`}
          matchId={match.id}
          players={players.map((p) => ({ id: p.playerId, name: p.displayName }))}
          roundNumber={editing?.number ?? rounds.length + 1}
          totalRounds={maxRounds ?? 10}
          initial={editing ? inputToSkullKingValues(editing.input as SkullKingRoundInput) : undefined}
          roundId={editing?.id}
        />
      )}

      {inProgress && !isSkullKing && (
        <RoundForm
          key={editing?.id ?? `new-${rounds.length}`}
          matchId={match.id}
          players={players.map((p) => ({ id: p.playerId, name: p.displayName }))}
          initial={editing ? inputToValues(editing.input as StoredTarotInput) : undefined}
          roundId={editing?.id}
          roundNumber={editing?.number ?? rounds.length + 1}
        />
      )}

      {inProgress && allPlayed && !editing && (
        <p className="rounded-xl bg-emerald-500/10 p-4 text-sm text-emerald-800 dark:text-emerald-300">
          Les {maxRounds} manches sont jouées : tu peux terminer la partie pour enregistrer le classement.
        </p>
      )}

      {rounds.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="font-semibold">Historique des {unit}s</h2>
          <ul className="flex flex-col divide-y divide-current/10 rounded-xl border border-current/10">
            {[...rounds].reverse().map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                <span>
                  <span className="mr-2 font-mono opacity-60">{r.number}.</span>
                  {isSkullKing
                    ? summarizeSkullKingRound(r.input as SkullKingRoundInput, nameOf)
                    : summarizeRound(r.input as StoredTarotInput, nameOf)}
                </span>
                {inProgress && (
                  <Link href={`/parties/${match.id}?donne=${r.id}`} className="shrink-0 text-xs font-medium underline">
                    Modifier
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {inProgress && (
        <section className="flex flex-wrap gap-3 border-t border-current/10 pt-5">
          {rounds.length > 0 && (
            <form action={deleteLastRoundAction}>
              <input type="hidden" name="matchId" value={match.id} />
              <ConfirmButton className={secondaryButton} message={`Annuler la dernière ${unit} saisie ?`}>
                Annuler la dernière {unit}
              </ConfirmButton>
            </form>
          )}
          <form action={finishMatchAction}>
            <input type="hidden" name="matchId" value={match.id} />
            <ConfirmButton
              className="rounded-lg bg-emerald-600 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
              message={`Terminer la partie ? Le classement et les points de progression seront enregistrés, et les ${unit}s ne seront plus modifiables.`}
            >
              Terminer la partie
            </ConfirmButton>
          </form>
          <form action={deleteMatchAction}>
            <input type="hidden" name="matchId" value={match.id} />
            <ConfirmButton
              className="rounded-lg border border-red-500/40 px-3 py-2 text-sm text-red-600 hover:bg-red-500/10 dark:text-red-400"
              message="Abandonner et supprimer cette partie ?"
            >
              Abandonner
            </ConfirmButton>
          </form>
        </section>
      )}
    </>
  );
}

export default function MatchPage({ params, searchParams }: PageProps<"/parties/[id]">) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-10">
      <Suspense fallback={<div className="h-96 animate-pulse rounded-xl bg-current/5" />}>
        <MatchContent params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
