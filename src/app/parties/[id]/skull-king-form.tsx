"use client";

import { useActionState, useMemo, useState } from "react";
import { saveRoundAction, type MatchFormState } from "../actions";
import { buildSkullKingInput, fieldKey, type SkullKingFormValues } from "@/games/skull-king/form";

type PlayerOption = { id: string; name: string };

const control =
  "w-full rounded-lg border border-black/15 bg-white px-2.5 py-2 text-base text-black outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-500/30 dark:border-white/15 dark:bg-white/5 dark:text-white";

export function SkullKingForm({
  matchId,
  players,
  roundNumber,
  totalRounds,
  initial,
  roundId,
}: {
  matchId: string;
  players: PlayerOption[];
  roundNumber: number;
  totalRounds: number;
  initial?: SkullKingFormValues;
  roundId?: string;
}) {
  const [values, setValues] = useState<SkullKingFormValues>(initial ?? {});
  const [state, action, pending] = useActionState<MatchFormState, FormData>(saveRoundAction, {});
  const set = (key: string, value: string) => setValues((v) => ({ ...v, [key]: value }));

  const playerIds = useMemo(() => players.map((p) => p.id), [players]);
  const built = useMemo(() => buildSkullKingInput(values, playerIds, roundNumber), [values, playerIds, roundNumber]);
  const counts = Array.from({ length: roundNumber + 1 }, (_, i) => i);

  // Total des plis saisis, pour prévenir quand il ne correspond pas au nombre de cartes.
  const tricks = players.reduce((sum, p) => sum + (Number(values[fieldKey("won", p.id)]) || 0), 0);
  const allWonFilled = players.every((p) => (values[fieldKey("won", p.id)] ?? "") !== "");

  return (
    <form action={action} className="flex flex-col gap-5 rounded-xl border border-current/10 p-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-semibold">
          {roundId ? `Modifier la manche ${roundNumber}` : `Manche ${roundNumber}`}
          {" "}
          <span className="ml-1 text-sm font-normal opacity-60">sur {totalRounds}</span>
        </h2>
        <p className="text-sm opacity-60">{roundNumber} carte{roundNumber > 1 ? "s" : ""} chacun</p>
      </div>

      <input type="hidden" name="matchId" value={matchId} />
      {roundId && <input type="hidden" name="roundId" value={roundId} />}

      <ul className="flex flex-col gap-3">
        {players.map((p) => {
          const bid = values[fieldKey("bid", p.id)] ?? "";
          const won = values[fieldKey("won", p.id)] ?? "";
          const preview = built.ok ? built.result.scores[p.id] : null;
          const hit = bid !== "" && won !== "" && bid === won;
          const miss = bid !== "" && won !== "" && bid !== won;

          return (
            <li key={p.id} className="flex flex-col gap-2 rounded-lg border border-current/10 p-3">
              <div className="flex items-center justify-between gap-3">
                <span className="font-medium">{p.name}</span>
                <span className="flex items-center gap-2 text-sm">
                  {hit && <span className="text-emerald-600 dark:text-emerald-400">Pari réussi</span>}
                  {miss && <span className="text-red-600 dark:text-red-400">Pari raté</span>}
                  {preview !== null && (
                    <span className={`font-mono font-semibold ${preview > 0 ? "text-emerald-600 dark:text-emerald-400" : preview < 0 ? "text-red-600 dark:text-red-400" : ""}`}>
                      {preview > 0 ? "+" : ""}{preview}
                    </span>
                  )}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <label className="flex flex-col gap-1 text-xs font-medium opacity-80">
                  Pari
                  <select
                    name={fieldKey("bid", p.id)}
                    value={bid}
                    onChange={(e) => set(fieldKey("bid", p.id), e.target.value)}
                    className={control}
                  >
                    <option value="">—</option>
                    {counts.map((n) => <option key={n} value={n}>{n}</option>)}
                  </select>
                </label>
                <label className="flex flex-col gap-1 text-xs font-medium opacity-80">
                  Plis gagnés
                  <select
                    name={fieldKey("won", p.id)}
                    value={won}
                    onChange={(e) => set(fieldKey("won", p.id), e.target.value)}
                    className={control}
                  >
                    <option value="">—</option>
                    {counts.map((n) => <option key={n} value={n}>{n}</option>)}
                  </select>
                </label>
                <label className="flex flex-col gap-1 text-xs font-medium opacity-80">
                  Bonus
                  <input
                    name={fieldKey("bonus", p.id)}
                    type="number"
                    inputMode="numeric"
                    min={0}
                    step={10}
                    placeholder="0"
                    value={values[fieldKey("bonus", p.id)] ?? ""}
                    onChange={(e) => set(fieldKey("bonus", p.id), e.target.value)}
                    className={control}
                  />
                </label>
              </div>
            </li>
          );
        })}
      </ul>

      <p className="text-xs opacity-60">
        Le bonus (14, pirates, sirènes…) ne compte que si le pari est réussi.
        {allWonFilled && tricks < roundNumber && ` Plis attribués : ${tricks} sur ${roundNumber} (normal si un pli a été annulé).`}
      </p>

      {!built.ok && <p aria-live="polite" className="rounded-lg bg-current/5 p-3 text-sm opacity-80">{built.error}</p>}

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
          {pending ? "Enregistrement…" : roundId ? "Enregistrer les modifications" : "Valider la manche"}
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
