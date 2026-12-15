"use client";

import Link from "next/link";
import { useActionState } from "react";
import { continueAsGuestAction, type GuestFormState } from "./actions";

const input =
  "w-full rounded-lg border border-black/15 bg-white px-3 py-2.5 text-base text-black outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-500/30 dark:border-white/15 dark:bg-white/5 dark:text-white";

/**
 * Le choix proposé quand on lance ou rejoint une partie sans être identifié :
 * se connecter (conseillé), ou continuer en invité avec le nom de son choix.
 */
export function IdentityChoice({ redirectTo }: { redirectTo: string }) {
  const [state, action, pending] = useActionState<GuestFormState, FormData>(continueAsGuestAction, {});
  const query = `?redirectTo=${encodeURIComponent(redirectTo)}`;

  return (
    <div className="flex flex-col gap-5">
      <section className="flex flex-col gap-3 rounded-xl border border-violet-500/40 bg-violet-500/5 p-4">
        <h2 className="font-semibold">Avec ton compte</h2>
        <p className="text-sm opacity-70">Tes scores, tes badges et le classement de tes groupes te suivent partout.</p>
        <Link
          href={`/auth/sign-in${query}`}
          className="rounded-lg bg-violet-600 px-4 py-2.5 text-center font-semibold text-white transition hover:bg-violet-700"
        >
          Se connecter
        </Link>
        <p className="text-center text-sm opacity-70">
          Pas encore de compte ?{" "}
          <Link href={`/auth/sign-up${query}`} className="font-semibold underline">
            En créer un
          </Link>
        </p>
      </section>

      <p className="text-center text-sm opacity-50" aria-hidden>
        — ou —
      </p>

      <form action={action} className="flex flex-col gap-3 rounded-xl border border-current/10 p-4">
        <input type="hidden" name="redirectTo" value={redirectTo} />
        <h2 className="font-semibold">Sans compte</h2>
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Ton nom pour la partie
          <input
            name="name"
            required
            maxLength={30}
            autoComplete="nickname"
            placeholder="Camille"
            defaultValue={state.name}
            className={input}
          />
        </label>
        {state.error && (
          <p role="alert" className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-600 dark:text-red-400">
            {state.error}
          </p>
        )}
        <button
          type="submit"
          disabled={pending}
          className="rounded-lg border border-current/20 px-4 py-2.5 font-semibold transition hover:bg-current/5 disabled:opacity-60"
        >
          {pending ? "Un instant…" : "Jouer sans compte"}
        </button>
        <p className="text-xs opacity-60">
          Tu restes reconnu sur ce téléphone. Si tu crées un compte plus tard depuis ce téléphone, tu gardes tes parties.
        </p>
      </form>
    </div>
  );
}
