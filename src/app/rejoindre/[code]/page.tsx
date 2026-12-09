import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentPlayer } from "@/lib/player";
import { findGroupByCode, getRole } from "@/lib/groups";
import { isValidInviteCode, normalizeInviteCode } from "@/lib/group-input";
import { JoinGroupForm } from "../../groupes/forms";

async function Invitation({ params }: { params: PageProps<"/rejoindre/[code]">["params"] }) {
  const code = normalizeInviteCode((await params).code);

  // Page publique (proxy.ts) : si on n'est pas connecté, on passe par la connexion
  // puis on revient ici grâce à redirectTo.
  const player = await getCurrentPlayer();
  if (!player) redirect(`/auth/sign-in?redirectTo=${encodeURIComponent(`/rejoindre/${code}`)}`);

  const group = isValidInviteCode(code) ? await findGroupByCode(code) : null;
  if (!group) {
    return (
      <>
        <h1 className="text-2xl font-bold">Invitation invalide</h1>
        <p className="opacity-70">Ce code n&apos;existe pas ou n&apos;est plus valable. Demande un nouveau lien à ton ami.</p>
        <Link href="/groupes" className="font-semibold underline">Mes groupes</Link>
      </>
    );
  }

  if (await getRole(group.id, player.id)) redirect(`/groupes/${group.id}`);

  return (
    <>
      <h1 className="text-2xl font-bold">Rejoindre « {group.name} »</h1>
      <p className="opacity-70">Tu as été invité à rejoindre ce groupe. Confirme pour en faire partie.</p>
      <JoinGroupForm defaultCode={code} />
    </>
  );
}

export default function RejoindrePage({ params }: PageProps<"/rejoindre/[code]">) {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-5 px-4 py-12">
      <Suspense fallback={<div className="h-48 animate-pulse rounded-xl bg-current/5" />}>
        <Invitation params={params} />
      </Suspense>
    </main>
  );
}
