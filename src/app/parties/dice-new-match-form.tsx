"use client";

import { useActionState, useState } from "react";
import { createDiceMatchAction, type DiceFormState } from "./des-menteurs-actions";
import { SeatPicker } from "./seat-picker";

type Member = { playerId: string; displayName: string; isGuest: boolean };

export function DiceNewMatchForm({
  groupId,
  members,
  min,
  max,
  meId,
}: {
  groupId: string;
  members: Member[];
  min: number;
  max: number;
  meId: string;
}) {
  const [state, action, pending] = useActionState<DiceFormState, FormData>(createDiceMatchAction, {});
  const [selected, setSelected] = useState<string[]>([]);
  const count = selected.length;
  const valid = count >= min && count <= max;

  return (
    <form action={action} className="flex flex-col gap-6">
      <input type="hidden" name="groupId" value={groupId} />

      <p className="rounded-xl bg-violet-500/10 p-4 text-sm">
        Chacun joue depuis <strong>son téléphone</strong> : ses dés restent secrets. Chaque joueur reçoit 5 dés, annonce
        à son tour combien de dés montrent une face (les ★ sont des jokers) ou crie « Menteur ! ». Le dernier en lice gagne.
        Tu seras le <strong>meneur</strong> : tu peux retirer un joueur absent.
      </p>

      <SeatPicker
        members={members}
        selected={selected}
        onChange={setSelected}
        min={min}
        max={max}
        meId={meId}
        allowGuests={false}
        orderHint="Place-les comme autour de la vraie table : les annonces tournent dans ce sens, le premier de la liste ouvre la partie."
      />

      {state.error && (
        <p role="alert" className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-600 dark:text-red-400">{state.error}</p>
      )}

      <button
        type="submit"
        disabled={pending || !valid}
        className="rounded-lg bg-violet-600 px-4 py-2.5 font-semibold text-white transition hover:bg-violet-700 disabled:opacity-50"
      >
        {pending ? "Lancement…" : valid ? `Lancer les dés à ${count} joueurs` : `Choisis ${count < min ? `au moins ${min}` : `${max} au plus`}`}
      </button>
    </form>
  );
}
