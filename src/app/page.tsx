import Link from "next/link";
import { Suspense } from "react";
import { getCurrentPlayer } from "@/lib/player";
import { GAMES } from "@/games/catalog";
import { signOutAction } from "./auth/actions";

async function UserBar() {
  const player = await getCurrentPlayer();
  if (!player) {
    return (
      <Link href="/auth/sign-in" className="rounded-lg bg-violet-600 px-3 py-1.5 text-sm font-semibold text-white">
        Connexion
      </Link>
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
      <button type="submit" className="rounded-lg border border-current/20 px-3 py-1.5 text-sm hover:bg-current/5">
        Déconnexion
      </button>
    </form>
  );
}

async function Greeting() {
  const player = await getCurrentPlayer();
  return player ? `Salut ${player.displayName} ! À quoi on joue ce soir ?` : "Connecte-toi pour suivre tes parties.";
}

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-8 px-4 py-10">
      <header className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-bold">🎲 Mauvais Joueurs</h1>
        <Suspense fallback={<span className="h-8 w-24 animate-pulse rounded-lg bg-current/10" />}>
          <UserBar />
        </Suspense>
      </header>

      <section>
        <p className="mb-4 min-h-6 opacity-70">
          <Suspense fallback={null}>
            <Greeting />
          </Suspense>
        </p>
        <ul className="grid gap-3 sm:grid-cols-3">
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
