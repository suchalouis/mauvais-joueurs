import Link from "next/link";
import { JoinByCodeForm } from "../groupes/forms";

/** « Rejoindre une partie » : page publique, le choix compte / invité vient après le code. */
export default function RejoindrePage() {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 px-4 py-12">
      <div className="flex flex-col gap-2">
        <Link href="/" className="text-sm opacity-70 hover:underline">← Accueil</Link>
        <h1 className="text-2xl font-bold">Rejoindre une partie</h1>
        <p className="opacity-70">Entre le code que t&apos;a donné l&apos;organisateur.</p>
      </div>
      <JoinByCodeForm />
    </main>
  );
}
