import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentPlayer } from "@/lib/player";

// Page protégée (proxy.ts) : point de départ du futur profil / progression.
async function Profile() {
  const player = await getCurrentPlayer();
  if (!player) redirect("/auth/sign-in?redirectTo=/profil");

  return (
    <>
      <h1 className="text-2xl font-bold">{player.displayName}</h1>
      <p className="opacity-70">
        Membre depuis le {player.createdAt.toLocaleDateString("fr-FR", { dateStyle: "long" })}.
      </p>
      <p className="rounded-xl border border-dashed border-current/20 p-6 text-center opacity-60">
        Ta progression apparaîtra ici après tes premières parties.
      </p>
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
