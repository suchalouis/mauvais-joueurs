"use client";

import { useActionState, useState } from "react";
import { createMatchAction, type MatchFormState } from "./actions";

export function NewMatchForm({
  groupId,
  gameSlug,
  members,
  min,
  max,
}: {
  groupId: string;
  gameSlug: string;
  members: { playerId: string; displayName: string; isGuest: boolean }[];
  min: number;
  max: number;
}) {
  const [state, action, pending] = useActionState<MatchFormState, FormData>(createMatchAction, {});
  const [selected, setSelected] = useState<string[]>([]);
  const count = selected.length;
  const valid = count >= min && count <= max;

  const toggle = (id: string) =>
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="groupId" value={groupId} />
      <input type="hidden" name="gameSlug" value={gameSlug} />

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-medium">
          Qui joue ? <span className="font-normal opacity-60">({min} à {max} joueurs)</span>
        </legend>
        {members.map((m) => {
          const checked = selected.includes(m.playerId);
          const disabled = !checked && count >= max;
          return (
            <label
              key={m.playerId}
              className={`flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 transition ${checked ? "border-violet-600 bg-violet-500/10" : "border-current/10 hover:bg-current/5"} ${disabled ? "cursor-not-allowed opacity-40" : ""}`}
            >
              <input
                type="checkbox"
                name="playerId"
                value={m.playerId}
                checked={checked}
                disabled={disabled}
                onChange={() => toggle(m.playerId)}
                className="size-5 accent-violet-600"
              />
              <span className="font-medium">{m.displayName}</span>
              {m.isGuest && <span className="rounded-full bg-current/10 px-2 py-0.5 text-xs opacity-70">Invité</span>}
            </label>
          );
        })}
      </fieldset>

      {state.error && (
        <p role="alert" className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-600 dark:text-red-400">
          {state.error}
        </p>
      )}

      <button
        type="submit"
        disabled={pending || !valid}
        className="rounded-lg bg-violet-600 px-4 py-2.5 font-semibold text-white transition hover:bg-violet-700 disabled:opacity-50"
      >
        {pending ? "Création…" : valid ? `Commencer à ${count}` : `Choisis ${count < min ? `au moins ${min}` : `${max} au plus`}`}
      </button>
    </form>
  );
}
