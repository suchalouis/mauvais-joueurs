import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentPlayer } from "@/lib/player";
import { getMyGroups } from "@/lib/groups";
import { LaunchGroupForm } from "../groupes/forms";

/** « Lancer une partie » : avec un nouveau groupe, ou avec un groupe existant. */
async function Launch() {
  const player = await getCurrentPlayer();
  if (!player) redirect("/bienvenue?redirectTo=/jouer");
  const groups = await getMyGroups(player.id);

  return (
    <>
      <section className="flex flex-col gap-3 rounded-xl border border-current/10 p-4">
        <h2 className="font-semibold">Nouveau groupe</h2>
        <p className="text-sm opacity-70">
          Tu obtiens un code à donner à tes amis. Une fois qu&apos;ils l&apos;ont rejoint, tu choisis le jeu.
        </p>
        <LaunchGroupForm placeholder={`La table de ${player.displayName}`} />
      </section>

      {groups.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="font-semibold">Ou avec un de tes groupes</h2>
          <ul className="flex flex-col gap-2">
            {groups.map((g) => (
              <li key={g.id}>
                <Link
                  href={`/groupes/${g.id}`}
                  className="flex items-center justify-between gap-3 rounded-xl border border-current/10 p-4 transition hover:bg-current/5"
                >
                  <span className="font-semibold">{g.name}</span>
                  <span className="text-sm opacity-60">
                    {g.memberCount} joueur{g.memberCount > 1 ? "s" : ""} →
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

export default function JouerPage() {
  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col gap-6 px-4 py-10">
      <div className="flex flex-col gap-2">
        <Link href="/" className="text-sm opacity-70 hover:underline">← Accueil</Link>
        <h1 className="text-2xl font-bold">Lancer une partie</h1>
      </div>
      <Suspense fallback={<div className="h-64 animate-pulse rounded-xl bg-current/5" />}>
        <Launch />
      </Suspense>
    </main>
  );
}
