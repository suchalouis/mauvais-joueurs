import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentPlayer } from "@/lib/player";
import { findGroupByCode, getRole } from "@/lib/groups";
import { isValidInviteCode, normalizeInviteCode } from "@/lib/group-input";
import { JoinGroupForm } from "../../groupes/forms";
import { IdentityChoice } from "../../bienvenue/identity-choice";

async function Invitation({ params }: { params: PageProps<"/rejoindre/[code]">["params"] }) {
  const code = normalizeInviteCode((await params).code);

  const group = isValidInviteCode(code) ? await findGroupByCode(code) : null;
  if (!group) {
    return (
      <>
        <h1 className="text-2xl font-bold">Invitation invalide</h1>
        <p className="opacity-70">Ce code n&apos;existe pas ou n&apos;est plus valable. Demande un nouveau code à ton ami.</p>
        <Link href="/rejoindre" className="font-semibold underline">Saisir un autre code</Link>
      </>
    );
  }

  // Page publique (proxy.ts) : sans joueur sur ce navigateur, on propose de se connecter
  // ou de continuer sans compte, puis on revient ici.
  const player = await getCurrentPlayer();
  if (!player) {
    return (
      <>
        <div>
          <h1 className="text-2xl font-bold">Rejoindre « {group.name} »</h1>
          <p className="mt-1 opacity-70">Avant d&apos;entrer, dis-nous qui tu es.</p>
        </div>
        <IdentityChoice redirectTo={`/rejoindre/${code}`} />
      </>
    );
  }

  if (await getRole(group.id, player.id)) redirect(`/groupes/${group.id}`);

  return (
    <>
      <h1 className="text-2xl font-bold">Rejoindre « {group.name} »</h1>
      <p className="opacity-70">
        Tu vas jouer sous le nom <strong>{player.displayName}</strong>. Confirme pour entrer dans le groupe.
      </p>
      <JoinGroupForm defaultCode={code} />
    </>
  );
}

export default function InvitationPage({ params }: PageProps<"/rejoindre/[code]">) {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-5 px-4 py-12">
      <Suspense fallback={<div className="h-48 animate-pulse rounded-xl bg-current/5" />}>
        <Invitation params={params} />
      </Suspense>
    </main>
  );
}
