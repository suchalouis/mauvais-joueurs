"use client";

import { useActionState, useState } from "react";
import { getGame } from "@/games/catalog";
import { createMatchAction, type MatchFormState } from "./actions";
import { SeatPicker } from "./seat-picker";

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

  const direction = getGame(gameSlug)?.playDirection;
  const orderHint =
    direction === "counterclockwise"
      ? "Place-les comme autour de la vraie table, dans le sens des aiguilles d'une montre. Le premier de la liste donne en premier, puis la donne passe à sa droite (on joue à l'envers des aiguilles d'une montre)."
      : "Place-les comme autour de la vraie table, dans le sens des aiguilles d'une montre. Le premier de la liste donne en premier, puis la donne passe à sa gauche.";

  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="groupId" value={groupId} />
      <input type="hidden" name="gameSlug" value={gameSlug} />

      <SeatPicker
        members={members}
        selected={selected}
        onChange={setSelected}
        min={min}
        max={max}
        orderHint={orderHint}
      />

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
