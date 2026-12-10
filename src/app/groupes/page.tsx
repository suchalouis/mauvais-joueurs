import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentPlayer } from "@/lib/player";
import { getMyGroups } from "@/lib/groups";
import { CreateGroupForm, JoinGroupForm } from "./forms";

async function MyGroups() {
  const player = await getCurrentPlayer();
  if (!player) redirect("/auth/sign-in?redirectTo=/groupes");
  const groups = await getMyGroups(player.id);

  if (groups.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-current/20 p-6 text-center opacity-60">
        Tu n&apos;as pas encore de groupe. Crée le tien ou rejoins celui d&apos;un ami avec son code.
      </p>
    );
  }

  return (
    <ul className="flex flex-col gap-3">
      {groups.map((g) => (
        <li key={g.id}>
          <Link
            href={`/groupes/${g.id}`}
            className="flex items-center justify-between gap-3 rounded-xl border border-current/10 p-4 transition hover:bg-current/5"
          >
            <span className="font-semibold">{g.name}</span>
            <span className="text-sm opacity-60">
              {g.memberCount} joueur{g.memberCount > 1 ? "s" : ""}
              {g.role === "owner" ? " · propriétaire" : ""}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default function GroupesPage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-8 px-4 py-10">
      <div className="flex flex-col gap-2">
        <Link href="/" className="text-sm opacity-70 hover:underline">← Accueil</Link>
        <h1 className="text-2xl font-bold">Mes groupes</h1>
      </div>

      <Suspense fallback={<div className="h-24 animate-pulse rounded-xl bg-current/5" />}>
        <MyGroups />
      </Suspense>

      <div className="grid gap-6 sm:grid-cols-2">
        <section className="flex flex-col gap-3 rounded-xl border border-current/10 p-4">
          <h2 className="font-semibold">Créer un groupe</h2>
          <CreateGroupForm />
        </section>
        <section className="flex flex-col gap-3 rounded-xl border border-current/10 p-4">
          <h2 className="font-semibold">Rejoindre un groupe</h2>
          <JoinGroupForm />
        </section>
      </div>
    </main>
  );
}
