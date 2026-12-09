import { Suspense } from "react";
import { AuthForm } from "./auth-form";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

async function Form({ mode, searchParams }: { mode: "sign-in" | "sign-up"; searchParams: SearchParams }) {
  const { redirectTo } = await searchParams;
  return <AuthForm mode={mode} redirectTo={typeof redirectTo === "string" ? redirectTo : "/"} />;
}

export function AuthPage({ mode, searchParams }: { mode: "sign-in" | "sign-up"; searchParams: SearchParams }) {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center px-4 py-12">
      <p className="mb-2 text-center text-3xl">🎲</p>
      <h1 className="mb-8 text-center text-2xl font-bold">{mode === "sign-up" ? "Créer un compte" : "Connexion"}</h1>
      <Suspense fallback={<div className="h-64 animate-pulse rounded-xl bg-current/5" />}>
        <Form mode={mode} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
