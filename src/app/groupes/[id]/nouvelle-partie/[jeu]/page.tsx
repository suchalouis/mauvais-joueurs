import Link from "next/link";
import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { getCurrentPlayer } from "@/lib/player";
import { getGroupDetail } from "@/lib/groups";
import { hasScoreSheet } from "@/lib/matches";
import { isUuid } from "@/lib/group-input";
import { getGame } from "@/games/catalog";
import { WOLF_SLUG } from "@/lib/wolf";
import { DICE_SLUG } from "@/lib/dice";
import { NewMatchForm } from "../../../../parties/new-match-form";
import { WolfNewMatchForm } from "../../../../parties/wolf-new-match-form";
import { DiceNewMatchForm } from "../../../../parties/dice-new-match-form";

async function Content({ params }: { params: PageProps<"/groupes/[id]/nouvelle-partie/[jeu]">["params"] }) {
  const { id, jeu } = await params;
  const game = getGame(jeu);
  const isWolf = jeu === WOLF_SLUG;
  const isDice = jeu === DICE_SLUG;
  if (!isUuid(id) || !game || (!hasScoreSheet(jeu) && !isWolf && !isDice)) notFound();

  const player = await getCurrentPlayer();
  if (!player) redirect(`/auth/sign-in?redirectTo=/groupes/${id}/nouvelle-partie/${jeu}`);
  const detail = await getGroupDetail(id, player.id);
  if (!detail) notFound();

  return (
    <>
      <div className="flex flex-col gap-1">
        <Link href={`/groupes/${id}`} className="text-sm opacity-70 hover:underline">← {detail.group.name}</Link>
        <h1 className="text-2xl font-bold">Nouvelle partie de {game.name}</h1>
      </div>
      {isDice ? (
        <DiceNewMatchForm
          groupId={id}
          members={detail.members}
          min={game.minPlayers}
          max={game.maxPlayers}
          meId={player.id}
        />
      ) : isWolf ? (
        <WolfNewMatchForm
          groupId={id}
          members={detail.members}
          min={game.minPlayers}
          max={game.maxPlayers}
          meId={player.id}
        />
      ) : (
        <NewMatchForm
          groupId={id}
          gameSlug={jeu}
          members={detail.members}
          min={game.minPlayers}
          max={game.maxPlayers}
        />
      )}
    </>
  );
}

export default function NewMatchPage({ params }: PageProps<"/groupes/[id]/nouvelle-partie/[jeu]">) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-10">
      <Suspense fallback={<div className="h-64 animate-pulse rounded-xl bg-current/5" />}>
        <Content params={params} />
      </Suspense>
    </main>
  );
}
