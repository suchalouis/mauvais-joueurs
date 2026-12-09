"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signInAction, signUpAction, type AuthFormState } from "./actions";

const input =
  "w-full rounded-lg border border-black/15 bg-white px-3 py-2.5 text-base text-black outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-500/30 dark:border-white/15 dark:bg-white/5 dark:text-white";

export function AuthForm({ mode, redirectTo }: { mode: "sign-in" | "sign-up"; redirectTo: string }) {
  const isSignUp = mode === "sign-up";
  const [state, action, pending] = useActionState<AuthFormState, FormData>(
    isSignUp ? signUpAction : signInAction,
    {},
  );
  const otherQuery = redirectTo !== "/" ? `?redirectTo=${encodeURIComponent(redirectTo)}` : "";

  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="redirectTo" value={redirectTo} />

      {isSignUp && (
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Pseudo
          <input name="name" required autoComplete="nickname" defaultValue={state.name} className={input} />
        </label>
      )}

      <label className="flex flex-col gap-1.5 text-sm font-medium">
        E-mail
        <input name="email" type="email" required autoComplete="email" defaultValue={state.email} className={input} />
      </label>

      <label className="flex flex-col gap-1.5 text-sm font-medium">
        Mot de passe
        <input
          name="password"
          type="password"
          required
          minLength={isSignUp ? 8 : undefined}
          autoComplete={isSignUp ? "new-password" : "current-password"}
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
        className="mt-2 rounded-lg bg-violet-600 px-4 py-2.5 font-semibold text-white transition hover:bg-violet-700 disabled:opacity-60"
      >
        {pending ? "Un instant…" : isSignUp ? "Créer mon compte" : "Se connecter"}
      </button>

      <p className="text-center text-sm opacity-70">
        {isSignUp ? (
          <>Déjà un compte ? <Link href={`/auth/sign-in${otherQuery}`} className="font-semibold underline">Se connecter</Link></>
        ) : (
          <>Pas encore de compte ? <Link href={`/auth/sign-up${otherQuery}`} className="font-semibold underline">S&apos;inscrire</Link></>
        )}
      </p>
    </form>
  );
}
