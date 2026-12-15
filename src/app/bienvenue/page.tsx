import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentPlayer } from "@/lib/player";
import { safeRedirect } from "@/lib/safe-redirect";
import { IdentityChoice } from "./identity-choice";

/** Où l'on arrive quand une page demande un joueur : se connecter, ou continuer en invité. */
async function Choice({ searchParams }: { searchParams: PageProps<"/bienvenue">["searchParams"] }) {
  const redirectTo = safeRedirect((await searchParams).redirectTo);
  if (await getCurrentPlayer()) redirect(redirectTo);
  return <IdentityChoice redirectTo={redirectTo} />;
}

export default function BienvenuePage({ searchParams }: PageProps<"/bienvenue">) {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 px-4 py-12">
      <div className="text-center">
        <p className="mb-2 text-3xl">🎲</p>
        <h1 className="text-2xl font-bold">Comment veux-tu jouer ?</h1>
      </div>
      <Suspense fallback={<div className="h-80 animate-pulse rounded-xl bg-current/5" />}>
        <Choice searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
