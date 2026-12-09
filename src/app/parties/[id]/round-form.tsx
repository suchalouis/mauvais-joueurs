"use client";

import { useActionState, useMemo, useState } from "react";
import { saveRoundAction, type MatchFormState } from "../actions";
import { buildTarotInput, DEFAULT_VALUES, type TarotFormValues } from "@/games/tarot/form";
import { CONTRACT_LABELS, requiredPoints } from "@/games/tarot/labels";

type PlayerOption = { id: string; name: string };

const radioBase = "rounded-lg border px-3 py-2 text-sm font-medium transition";
const radioOn = "border-violet-600 bg-violet-600 text-white";
const radioOff = "border-current/20 hover:bg-current/5";
const selectClass =
  "w-full rounded-lg border border-black/15 bg-white px-3 py-2.5 text-base text-black outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-500/30 dark:border-white/15 dark:bg-white/5 dark:text-white";

function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 text-sm font-medium">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            aria-pressed={value === o.value}
            onClick={() => onChange(o.value)}
            className={`${radioBase} ${value === o.value ? radioOn : radioOff}`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export function RoundForm({
  matchId,
  players,
  initial,
  roundId,
  roundNumber,
}: {
  matchId: string;
  players: PlayerOption[];
  initial?: TarotFormValues;
  roundId?: string;
  roundNumber: number;
}) {
  const [values, setValues] = useState<TarotFormValues>(
    initial ?? { ...DEFAULT_VALUES, takerId: players[0]?.id ?? "" },
  );
  const [state, action, pending] = useActionState<MatchFormState, FormData>(saveRoundAction, {});
  const set = <K extends keyof TarotFormValues>(key: K, value: TarotFormValues[K]) =>
    setValues((v) => ({ ...v, [key]: value }));

  const playerIds = useMemo(() => players.map((p) => p.id), [players]);
  const nameOf = (id: string) => players.find((p) => p.id === id)?.name ?? "?";
  const built = useMemo(() => buildTarotInput(values, playerIds), [values, playerIds]);
  const fivePlayers = players.length === 5;
  const oudlers = Number(values.oudlers) as 0 | 1 | 2 | 3;
  const needed = requiredPoints(oudlers);
  const points = values.points.trim() === "" ? null : Number(values.points);

  return (
    <form action={action} className="flex flex-col gap-5 rounded-xl border border-current/10 p-4">
      <h2 className="font-semibold">{roundId ? `Modifier la donne ${roundNumber}` : `Donne ${roundNumber}`}</h2>

      <input type="hidden" name="matchId" value={matchId} />
      {roundId && <input type="hidden" name="roundId" value={roundId} />}
      {(Object.keys(values) as (keyof TarotFormValues)[]).map((k) => (
        <input key={k} type="hidden" name={k} value={values[k]} />
      ))}

      <Segmented
        label="Preneur"
        value={values.takerId}
        options={players.map((p) => ({ value: p.id, label: p.name }))}
        onChange={(v) => set("takerId", v)}
      />

      {fivePlayers && (
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Joueur appelé
          <select value={values.partnerId} onChange={(e) => set("partnerId", e.target.value)} className={selectClass}>
            <option value="">— choisir —</option>
            {players.map((p) => (
              <option key={p.id} value={p.id}>
                {p.id === values.takerId ? `${p.name} (s'est appelé lui-même)` : p.name}
              </option>
            ))}
          </select>
        </label>
      )}

      <Segmented
        label="Contrat"
        value={values.contract}
        options={Object.entries(CONTRACT_LABELS).map(([value, label]) => ({ value, label }))}
        onChange={(v) => set("contract", v)}
      />

      <Segmented
        label="Bouts de l'attaque"
        value={values.oudlers}
        options={["0", "1", "2", "3"].map((n) => ({ value: n, label: n }))}
        onChange={(v) => set("oudlers", v)}
      />

      <label className="flex flex-col gap-1.5 text-sm font-medium">
        Points de l&apos;attaque (0 à 91)
        <input
          type="number"
          inputMode="numeric"
          min={0}
          max={91}
          step={1}
          value={values.points}
          onChange={(e) => set("points", e.target.value)}
          className={selectClass}
          placeholder={`Il en faut ${needed}`}
        />
        <span className="text-xs font-normal opacity-60">
          Avec {oudlers} bout{oudlers > 1 ? "s" : ""}, il faut {needed} points.
          {points !== null && Number.isFinite(points) && (
            <> Écart : {points - needed >= 0 ? "+" : ""}{points - needed}.</>
          )}
        </span>
      </label>

      <details className="rounded-lg border border-current/10 p-3">
        <summary className="cursor-pointer text-sm font-medium">Annonces et bonus (petit au bout, poignée, chelem)</summary>
        <div className="mt-4 flex flex-col gap-5">
          <Segmented
            label="Petit au bout"
            value={values.petitAuBout}
            options={[
              { value: "", label: "Non" },
              { value: "attack", label: "Attaque" },
              { value: "defense", label: "Défense" },
            ]}
            onChange={(v) => set("petitAuBout", v)}
          />
          <Segmented
            label="Poignée"
            value={values.poignee}
            options={[
              { value: "", label: "Aucune" },
              { value: "simple", label: "Simple" },
              { value: "double", label: "Double" },
              { value: "triple", label: "Triple" },
            ]}
            onChange={(v) => set("poignee", v)}
          />
          <Segmented
            label="Chelem"
            value={values.chelem}
            options={[
              { value: "", label: "Aucun" },
              { value: "announced_made", label: "Annoncé réussi" },
              { value: "unannounced_made", label: "Non annoncé réussi" },
              { value: "announced_failed", label: "Annoncé chuté" },
            ]}
            onChange={(v) => set("chelem", v)}
          />
        </div>
      </details>

      <div aria-live="polite" className="rounded-lg bg-current/5 p-3 text-sm">
        {built.ok ? (
          <>
            <p className="mb-2 font-semibold">
              {built.result.won ? "Contrat réussi" : "Contrat chuté"} de {Math.abs(built.result.margin)}
            </p>
            <ul className="grid grid-cols-2 gap-x-4 gap-y-1 sm:grid-cols-3">
              {players.map((p) => {
                const pts = built.result.scores[p.id] ?? 0;
                return (
                  <li key={p.id} className="flex justify-between gap-2">
                    <span className="truncate">{nameOf(p.id)}</span>
                    <span className={`font-mono font-semibold ${pts > 0 ? "text-emerald-600 dark:text-emerald-400" : pts < 0 ? "text-red-600 dark:text-red-400" : ""}`}>
                      {pts > 0 ? "+" : ""}{pts}
                    </span>
                  </li>
                );
              })}
            </ul>
          </>
        ) : (
          <p className="opacity-70">{built.error}</p>
        )}
      </div>

      {state.error && (
        <p role="alert" className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-600 dark:text-red-400">
          {state.error}
        </p>
      )}

      <div className="flex gap-3">
        <button
          type="submit"
          disabled={pending || !built.ok}
          className="rounded-lg bg-violet-600 px-4 py-2.5 font-semibold text-white transition hover:bg-violet-700 disabled:opacity-50"
        >
          {pending ? "Enregistrement…" : roundId ? "Enregistrer les modifications" : "Valider la donne"}
        </button>
        {roundId && (
          <a href={`/parties/${matchId}`} className="rounded-lg border border-current/20 px-4 py-2.5 font-medium hover:bg-current/5">
            Annuler
          </a>
        )}
      </div>
    </form>
  );
}
