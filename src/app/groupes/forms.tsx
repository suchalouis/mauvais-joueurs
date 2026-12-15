"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import {
  addGuestAction,
  createGroupAction,
  joinByCodeAction,
  joinGroupAction,
  launchGroupAction,
  type GroupFormState,
} from "./actions";

const inputClass =
  "w-full rounded-lg border border-black/15 bg-white px-3 py-2.5 text-base text-black outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-500/30 dark:border-white/15 dark:bg-white/5 dark:text-white";
const primaryButton =
  "rounded-lg bg-violet-600 px-4 py-2.5 font-semibold text-white transition hover:bg-violet-700 disabled:opacity-60";

function Error({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-600 dark:text-red-400">
      {message}
    </p>
  );
}

export function CreateGroupForm() {
  const [state, action, pending] = useActionState<GroupFormState, FormData>(createGroupAction, {});
  return (
    <form action={action} className="flex flex-col gap-3">
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        Nom du groupe
        <input name="name" required maxLength={40} placeholder="Les potes du vendredi" className={inputClass} />
      </label>
      <Error message={state.error} />
      <button type="submit" disabled={pending} className={primaryButton}>
        {pending ? "Création…" : "Créer le groupe"}
      </button>
    </form>
  );
}

export function JoinGroupForm({ defaultCode = "" }: { defaultCode?: string }) {
  const [state, action, pending] = useActionState<GroupFormState, FormData>(joinGroupAction, {});
  return (
    <form action={action} className="flex flex-col gap-3">
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        Code d&apos;invitation
        <input
          name="code"
          required
          defaultValue={defaultCode}
          maxLength={12}
          autoCapitalize="characters"
          autoComplete="off"
          placeholder="ABC123"
          className={`${inputClass} font-mono uppercase tracking-widest`}
        />
      </label>
      <Error message={state.error} />
      <button type="submit" disabled={pending} className={primaryButton}>
        {pending ? "Un instant…" : "Rejoindre"}
      </button>
    </form>
  );
}

/** « Lancer une partie » : crée le groupe de la partie, nom facultatif. */
export function LaunchGroupForm({ placeholder }: { placeholder: string }) {
  const [state, action, pending] = useActionState<GroupFormState, FormData>(launchGroupAction, {});
  return (
    <form action={action} className="flex flex-col gap-3">
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        <span>
          Nom du groupe <span className="font-normal opacity-60">(facultatif)</span>
        </span>
        <input name="name" maxLength={40} placeholder={placeholder} className={inputClass} />
      </label>
      <Error message={state.error} />
      <button type="submit" disabled={pending} className={primaryButton}>
        {pending ? "Création…" : "Créer et inviter mes amis"}
      </button>
    </form>
  );
}

/** « Rejoindre une partie » : le code donné par un ami. */
export function JoinByCodeForm() {
  const [state, action, pending] = useActionState<GroupFormState, FormData>(joinByCodeAction, {});
  return (
    <form action={action} className="flex flex-col gap-3">
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        Code de la partie
        <input
          name="code"
          required
          maxLength={12}
          autoCapitalize="characters"
          autoComplete="off"
          autoFocus
          placeholder="ABC123"
          className={`${inputClass} text-center font-mono text-2xl uppercase tracking-[0.3em]`}
        />
      </label>
      <Error message={state.error} />
      <button type="submit" disabled={pending} className={primaryButton}>
        {pending ? "Un instant…" : "Rejoindre"}
      </button>
    </form>
  );
}

export function AddGuestForm({ groupId }: { groupId: string }) {
  const [state, action, pending] = useActionState<GroupFormState, FormData>(addGuestAction, {});
  const formRef = useRef<HTMLFormElement>(null);

  // Vide le champ après un ajout réussi.
  useEffect(() => {
    if (state.ok) formRef.current?.reset();
  }, [state]);

  return (
    <form ref={formRef} action={action} className="flex flex-col gap-3">
      <input type="hidden" name="groupId" value={groupId} />
      <div className="flex gap-2">
        <input name="name" required maxLength={30} placeholder="Prénom de l'invité" className={inputClass} aria-label="Nom de l'invité" />
        <button type="submit" disabled={pending} className={`${primaryButton} shrink-0`}>
          Ajouter
        </button>
      </div>
      <Error message={state.error} />
    </form>
  );
}

/** Copie le lien d'invitation (construit côté navigateur pour avoir le bon domaine). */
export function CopyInviteButton({ code }: { code: string }) {
  const [copied, setCopied] = useState<"link" | "error" | null>(null);

  async function copy() {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/rejoindre/${code}`);
      setCopied("link");
    } catch {
      setCopied("error");
    }
    setTimeout(() => setCopied(null), 2500);
  }

  return (
    <button
      type="button"
      onClick={copy}
      className="rounded-lg border border-current/20 px-3 py-2 text-sm font-medium hover:bg-current/5"
    >
      {copied === "link" ? "Lien copié ✓" : copied === "error" ? "Copie impossible" : "Copier le lien"}
    </button>
  );
}

export function ConfirmButton({
  message,
  children,
  className,
}: {
  message: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <button
      type="submit"
      className={className}
      onClick={(e) => {
        if (!confirm(message)) e.preventDefault();
      }}
    >
      {children}
    </button>
  );
}
