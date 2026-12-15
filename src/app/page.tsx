import Link from "next/link";
import { Suspense } from "react";
import { getCurrentPlayer, isGuestPlayer } from "@/lib/player";
import { GAMES } from "@/games/catalog";
import { signOutAction } from "./auth/actions";

const pill = "rounded-lg border border-current/20 px-3 py-1.5 text-sm hover:bg-current/5";

/** Bouton utilisateur en haut de l'accueil : connexion, invité ou compte. */
async function UserBar() {
  const player = await getCurrentPlayer();
  if (!player) {
    return (
      <Link href="/auth/sign-in" className="rounded-lg bg-violet-600 px-3 py-1.5 text-sm font-semibold text-white">
        Connexion
      </Link>
    );
  }

  if (isGuestPlayer(player)) {
    return (
      <div className="flex items-center gap-3">
        <Link href="/groupes" className="text-sm font-medium hover:underline">
          {player.displayName} <span className="font-normal opacity-60">(invité)</span>
        </Link>
        <Link href="/auth/sign-up" className="rounded-lg bg-violet-600 px-3 py-1.5 text-sm font-semibold text-white">
          Créer mon compte
        </Link>
      </div>
    );
  }

  return (
    <form action={signOutAction} className="flex items-center gap-3">
      <Link href="/groupes" className="text-sm font-medium hover:underline">
        Mes groupes
      </Link>
      <Link href="/profil" className="text-sm font-medium hover:underline">
        {player.displayName}
      </Link>
      <button type="submit" className={pill}>
        Déconnexion
      </button>
    </form>
  );
}

async function Greeting() {
  const player = await getCurrentPlayer();
  return player ? `Salut ${player.displayName} ! À quoi on joue ce soir ?` : "Lance une partie ou rejoins celle de tes amis.";
}

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-10 px-4 py-10">
      <header className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-bold">🎲 Mauvais Joueurs</h1>
        <Suspense fallback={<span className="h-8 w-24 animate-pulse rounded-lg bg-current/10" />}>
          <UserBar />
        </Suspense>
      </header>

      <section className="flex flex-col gap-4">
        <p className="min-h-6 text-lg opacity-80">
          <Suspense fallback={null}>
            <Greeting />
          </Suspense>
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <Link
            href="/jouer"
            className="flex flex-col gap-1 rounded-2xl bg-violet-600 p-6 text-white shadow-sm transition hover:bg-violet-700"
          >
            <span className="text-3xl" aria-hidden>🃏</span>
            <span className="text-xl font-bold">Lancer une partie</span>
            <span className="text-sm opacity-80">Crée la table et invite tes amis avec un code.</span>
          </Link>
          <Link
            href="/rejoindre"
            className="flex flex-col gap-1 rounded-2xl border-2 border-violet-600 p-6 transition hover:bg-violet-500/10"
          >
            <span className="text-3xl" aria-hidden>🔑</span>
            <span className="text-xl font-bold">Rejoindre une partie</span>
            <span className="text-sm opacity-70">Entre le code donné par l&apos;organisateur.</span>
          </Link>
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-semibold opacity-80">Les jeux</h2>
        <ul className="grid gap-3 sm:grid-cols-2">
          {GAMES.map((g) => (
            <li key={g.slug} className="rounded-xl border border-current/10 p-4">
              <p className="font-semibold">{g.name}</p>
              <p className="text-sm opacity-60">
                {g.minPlayers}–{g.maxPlayers} joueurs · ×{g.weight}
              </p>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
