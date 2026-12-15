"use client";

import { moveSeat, shuffled } from "@/lib/seating";
import { TableView } from "./table-view";

type Member = { playerId: string; displayName: string; isGuest: boolean };

const iconButton =
  "grid size-9 place-items-center rounded-lg border border-current/15 text-base transition hover:bg-current/5 disabled:cursor-not-allowed disabled:opacity-30";

/**
 * Choix des joueurs ET de leur place autour de la table : on touche un joueur pour l'ajouter (il prend
 * la place suivante), puis on les remonte/descend pour qu'ils soient dans le même ordre que sur la vraie table.
 * Les identifiants sont envoyés dans cet ordre (champ « playerId »), qui devient l'ordre des places.
 */
export function SeatPicker({
  members,
  selected,
  onChange,
  max,
  min,
  meId,
  allowGuests = true,
  orderHint,
}: {
  members: Member[];
  selected: string[];
  onChange: (ids: string[]) => void;
  min: number;
  max: number;
  meId?: string;
  /** Faux quand chacun joue depuis son téléphone (loup-garou, dés) : un invité ajouté à la main ne peut pas être choisi. */
  allowGuests?: boolean;
  /** Phrase qui explique à quoi sert l'ordre pour ce jeu. */
  orderHint: string;
}) {
  const byId = new Map(members.map((m) => [m.playerId, m]));
  const count = selected.length;
  const toggle = (id: string) => onChange(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);

  const seated = selected.flatMap((id) => (byId.has(id) ? [{ id, name: byId.get(id)!.displayName }] : []));

  return (
    <div className="flex flex-col gap-6">
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-medium">
          Qui joue ? <span className="font-normal opacity-60">({min} à {max} joueurs)</span>
        </legend>
        {members.map((m) => {
          const checked = selected.includes(m.playerId);
          const disabled = (m.isGuest && !allowGuests) || (!checked && count >= max);
          return (
            <button
              key={m.playerId}
              type="button"
              aria-pressed={checked}
              disabled={disabled}
              onClick={() => toggle(m.playerId)}
              className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-left transition ${checked ? "border-violet-600 bg-violet-500/10" : "border-current/10 hover:bg-current/5"} ${disabled ? "cursor-not-allowed opacity-40" : ""}`}
            >
              <span className={`grid size-6 place-items-center rounded-md border text-sm font-bold ${checked ? "border-violet-600 bg-violet-600 text-white" : "border-current/30"}`} aria-hidden>
                {checked ? selected.indexOf(m.playerId) + 1 : ""}
              </span>
              <span className="font-medium">{m.displayName}</span>
              {m.playerId === meId && <span className="rounded-full bg-current/10 px-2 py-0.5 text-xs opacity-70">Toi</span>}
              {m.isGuest && (
                <span className="rounded-full bg-current/10 px-2 py-0.5 text-xs opacity-70">
                  {allowGuests ? "Invité" : "Sans téléphone"}
                </span>
              )}
            </button>
          );
        })}
      </fieldset>

      {seated.length >= 2 && (
        <section className="flex flex-col gap-3 rounded-xl border border-current/10 p-4" aria-label="Ordre autour de la table">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-semibold">Autour de la table</h2>
            <button type="button" className="rounded-lg border border-current/20 px-3 py-2 text-sm font-medium hover:bg-current/5" onClick={() => onChange(shuffled(selected))}>
              🎲 Mélanger
            </button>
          </div>
          <p className="text-sm opacity-70">{orderHint}</p>

          <TableView players={seated} meId={meId} />

          <ol className="flex flex-col gap-2">
            {seated.map((p, i) => (
              <li key={p.id} className="flex items-center gap-3 rounded-lg bg-current/5 px-3 py-2">
                <span className="w-5 text-center font-mono text-sm opacity-60">{i + 1}</span>
                <span className="min-w-0 flex-1 truncate font-medium">{p.name}</span>
                <button type="button" className={iconButton} disabled={i === 0} aria-label={`Monter ${p.name}`} onClick={() => onChange(moveSeat(selected, i, -1))}>↑</button>
                <button type="button" className={iconButton} disabled={i === seated.length - 1} aria-label={`Descendre ${p.name}`} onClick={() => onChange(moveSeat(selected, i, 1))}>↓</button>
              </li>
            ))}
          </ol>
        </section>
      )}

      {/* Envoyés dans l'ordre de la table. */}
      {selected.map((id) => (
        <input key={id} type="hidden" name="playerId" value={id} />
      ))}
    </div>
  );
}
