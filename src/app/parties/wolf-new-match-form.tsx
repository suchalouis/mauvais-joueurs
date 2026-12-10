"use client";

import { useActionState, useMemo, useState } from "react";
import { createWolfMatchAction, type WolfFormState } from "./loup-garou-actions";
import { SeatPicker } from "./seat-picker";
import { ROLE_HELP, ROLE_TITLES, SPECIAL_ROLES, composeRoles, type Role, type SpecialRole } from "@/games/loup-garou/engine";

/** « 2 loups-garous », « 3 villageois » : seul le loup-garou prend un s. */
const roleLabel = (r: Role, n: number) =>
  r === "loup" ? (n > 1 ? "loups-garous" : "loup-garou") : ROLE_TITLES[r].toLowerCase();

type Member = { playerId: string; displayName: string; isGuest: boolean };

export function WolfNewMatchForm({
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
  const [state, action, pending] = useActionState<WolfFormState, FormData>(createWolfMatchAction, {});
  const [selected, setSelected] = useState<string[]>([]);
  const [enabled, setEnabled] = useState<SpecialRole[]>([...SPECIAL_ROLES]);
  const count = selected.length;
  const valid = count >= min && count <= max;
  const iPlay = selected.includes(meId);

  const toggleRole = (r: SpecialRole) => setEnabled((e) => (e.includes(r) ? e.filter((x) => x !== r) : [...e, r]));

  // Aperçu de la composition (la même fonction que celle qui distribue les rôles).
  const composition = useMemo(() => {
    if (count < min) return null;
    const tally = new Map<Role, number>();
    for (const r of composeRoles(count, enabled)) tally.set(r, (tally.get(r) ?? 0) + 1);
    return [...tally.entries()];
  }, [count, min, enabled]);
  const dropped = count >= min ? enabled.filter((r) => !composition?.some(([k]) => k === r)) : [];

  return (
    <form action={action} className="flex flex-col gap-6">
      <input type="hidden" name="groupId" value={groupId} />

      <p className="rounded-xl bg-violet-500/10 p-4 text-sm">
        Chacun joue depuis <strong>son téléphone</strong>. Tu seras le <strong>meneur</strong> : ton téléphone lit
        l&apos;histoire à voix haute (« Le village s&apos;endort… ») et te permet de débloquer la partie.
        {iPlay ? " Tu joueras aussi." : " Tu ne joues pas : tu verras tous les rôles."}
      </p>

      <SeatPicker
        members={members}
        selected={selected}
        onChange={setSelected}
        min={min}
        max={max}
        meId={meId}
        allowGuests={false}
        orderHint="Place-les comme autour de la vraie table, dans le sens des aiguilles d'une montre : la liste des joueurs de la partie suivra cet ordre, pour savoir qui est voisin de qui."
      />

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-medium">Rôles spéciaux</legend>
        {SPECIAL_ROLES.map((r) => (
          <label key={r} className="flex cursor-pointer items-start gap-3 rounded-xl border border-current/10 px-4 py-3 hover:bg-current/5">
            <input
              type="checkbox"
              name="role"
              value={r}
              checked={enabled.includes(r)}
              onChange={() => toggleRole(r)}
              className="mt-0.5 size-5 accent-violet-600"
            />
            <span>
              <span className="font-medium">{ROLE_TITLES[r]}</span>
              <span className="block text-sm opacity-70">{ROLE_HELP[r]}</span>
            </span>
          </label>
        ))}
      </fieldset>

      {composition && (
        <p className="rounded-xl border border-current/10 p-4 text-sm" aria-live="polite">
          <span className="font-medium">Composition à {count} joueurs : </span>
          {composition.map(([r, n]) => `${n} ${roleLabel(r, n)}`).join(", ")}.
          {dropped.length > 0 && (
            <span className="mt-1 block opacity-70">
              Pas assez de joueurs pour : {dropped.map((r) => ROLE_TITLES[r].toLowerCase()).join(", ")} (il reste toujours au moins un villageois).
            </span>
          )}
        </p>
      )}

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
        {pending ? "Distribution des rôles…" : valid ? `Distribuer les rôles à ${count} joueurs` : `Choisis ${count < min ? `au moins ${min}` : `${max} au plus`}`}
      </button>
    </form>
  );
}
