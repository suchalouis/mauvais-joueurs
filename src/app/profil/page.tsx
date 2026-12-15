import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentPlayer, isGuestPlayer } from "@/lib/player";
import { getPlayerProgress } from "@/lib/matches";
import { getPlayerBadges } from "@/lib/stats";
import { BadgeSection } from "./badge-section";
import { getGame } from "@/games/catalog";

// Page protégée (proxy.ts) : compte ou invité.
async function Profile() {
  const player = await getCurrentPlayer();
  if (!player) redirect("/bienvenue?redirectTo=/profil");
  const [progress, { badges, seasonTitles }] = await Promise.all([getPlayerProgress(player.id), getPlayerBadges(player.id)]);
  const total = progress.reduce((sum, p) => sum + p.points, 0);

  return (
    <>
      <h1 className="text-2xl font-bold">{player.displayName}</h1>
      <p className="opacity-70">
        Membre depuis le {player.createdAt.toLocaleDateString("fr-FR", { dateStyle: "long" })}.
      </p>

      {isGuestPlayer(player) && (
        <p className="rounded-xl border border-violet-500/40 bg-violet-500/5 p-4 text-sm">
          Tu joues sans compte : ta progression n&apos;existe que sur ce téléphone.{" "}
          <Link href="/auth/sign-up?redirectTo=/profil" className="font-semibold underline">
            Crée un compte
          </Link>{" "}
          pour la garder (tes groupes et tes parties sont conservés).
        </p>
      )}

      {progress.length === 0 ? (
        <p className="rounded-xl border border-dashed border-current/20 p-6 text-center opacity-60">
          Ta progression apparaîtra ici après ta première partie terminée.
        </p>
      ) : (
        <section className="flex flex-col gap-3">
          <p className="text-4xl font-bold">
            {total} <span className="text-base font-medium opacity-60">points de progression</span>
          </p>
          <ul className="grid gap-3 sm:grid-cols-2">
            {progress.map((p) => (
              <li key={p.gameSlug} className="rounded-xl border border-current/10 p-4">
                <p className="font-semibold">{getGame(p.gameSlug)?.name ?? p.gameSlug}</p>
                <p className="text-2xl font-bold">{p.points} pts</p>
                <p className="text-sm opacity-60">
                  {p.played} partie{p.played > 1 ? "s" : ""} · {p.won} victoire{p.won > 1 ? "s" : ""}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {progress.length > 0 && (
        <Link href="/profil/statistiques" className="rounded-xl border border-current/10 px-4 py-3 font-medium hover:bg-current/5">
          📊 Voir mes statistiques détaillées →
        </Link>
      )}

      <BadgeSection badges={badges} seasonTitles={seasonTitles} />
    </>
  );
}

export default function ProfilPage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-10">
      <Link href="/" className="text-sm opacity-70 hover:underline">← Accueil</Link>
      <Suspense fallback={<div className="h-8 w-48 animate-pulse rounded-lg bg-current/10" />}>
        <Profile />
      </Suspense>
    </main>
  );
}
