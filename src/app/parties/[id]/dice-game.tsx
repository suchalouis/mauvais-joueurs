"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { ConfirmButton } from "../../groupes/forms";
import { useWakeLock } from "./use-wake-lock";
import { abandonDiceAction, diceActAction, diceKickAction } from "../des-menteurs-actions";
import { FACES, isValidBid, minimalRaise, type Action, type DiceView } from "@/games/des-menteurs/engine";

const POLL_MS = 2500;

const primary =
  "rounded-lg bg-violet-600 px-4 py-3 font-semibold text-white transition hover:bg-violet-700 disabled:opacity-50";
const danger =
  "rounded-lg bg-red-600 px-4 py-3 font-semibold text-white transition hover:bg-red-700 disabled:opacity-50";
const secondary = "rounded-lg border border-current/20 px-4 py-2.5 text-sm font-medium hover:bg-current/5 disabled:opacity-50";
const card = "rounded-xl border border-current/10 p-4";

/** Un dé, avec ses points en chiffres pour rester lisible sur un petit écran. */
function Die({ value, hot, dim }: { value: number; hot?: boolean; dim?: boolean }) {
  return (
    <span
      aria-label={`dé ${value}`}
      className={`grid size-10 place-items-center rounded-lg border-2 text-xl font-bold ${hot ? "border-violet-600 bg-violet-600 text-white" : "border-current/30 bg-current/5"} ${dim ? "opacity-40" : ""}`}
    >
      {value === 1 ? "★" : value}
    </span>
  );
}

const faceWord = (qty: number, face: number) => `${qty} × ${face}`;

export function DiceGame({
  matchId,
  initial,
  groupId,
  groupName,
}: {
  matchId: string;
  initial: DiceView;
  groupId: string;
  groupName: string;
}) {
  const [view, setView] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [gone, setGone] = useState(false);
  const [pending, startTransition] = useTransition();
  const versionRef = useRef(initial.version);

  useWakeLock(view.phase !== "over");

  const apply = useCallback((next: DiceView) => {
    setView((prev) => (next.version >= prev.version ? next : prev));
  }, []);

  useEffect(() => {
    versionRef.current = view.version;
  }, [view.version]);

  useEffect(() => {
    if (view.phase === "over") return;
    let stopped = false;
    const poll = async () => {
      if (document.hidden) return;
      try {
        const res = await fetch(`/api/parties/${matchId}/des-menteurs?v=${versionRef.current}`, { cache: "no-store" });
        if (res.status === 404) return void (!stopped && setGone(true));
        if (!res.ok || !res.headers.get("content-type")?.includes("json")) return;
        const data = (await res.json()) as { unchanged: boolean; view?: DiceView };
        if (!stopped && !data.unchanged && data.view) apply(data.view);
      } catch {
        // Réseau coupé : on réessaie au prochain tour.
      }
    };
    const timer = setInterval(poll, POLL_MS);
    document.addEventListener("visibilitychange", poll);
    return () => {
      stopped = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", poll);
    };
  }, [matchId, view.phase, apply]);

  const send = (action: Action) => {
    setError(null);
    startTransition(async () => {
      const r = await diceActAction(matchId, action);
      if ("error" in r) setError(r.error);
      else apply(r.view);
    });
  };

  const kick = () => {
    const who = view.players.find((p) => p.id === view.turnId)?.name ?? "ce joueur";
    if (!confirm(`Retirer ${who} de la partie ? Il sera éliminé et la manche recommencera.`)) return;
    setError(null);
    startTransition(async () => {
      const r = await diceKickAction(matchId);
      if ("error" in r) setError(r.error);
      else apply(r.view);
    });
  };

  if (gone) {
    return (
      <div className={card}>
        <p>Cette partie n&apos;existe plus (le meneur l&apos;a abandonnée).</p>
        <Link href={`/groupes/${groupId}`} className="mt-3 inline-block font-medium underline">Retour au groupe</Link>
      </div>
    );
  }

  const nameOf = (id: string) => view.players.find((p) => p.id === id)?.name ?? "?";
  const me = view.players.find((p) => p.id === view.meId);
  const myTurn = view.phase === "bidding" && view.turnId === view.meId;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <Link href={`/groupes/${groupId}`} className="text-sm opacity-70 hover:underline">← {groupName}</Link>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold">Dés menteurs</h1>
          <span className="rounded-full bg-violet-500/15 px-2.5 py-0.5 text-xs font-medium text-violet-700 dark:text-violet-300">
            {view.phase === "over" ? "Terminée" : `Manche ${view.round} · ${view.totalDice} dés`}
          </span>
        </div>
      </div>

      {error && (
        <p role="alert" className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-600 dark:text-red-400">{error}</p>
      )}

      {view.phase === "over" && view.ranking && (
        <section className={`${card} flex flex-col gap-3`}>
          <h2 className="text-lg font-bold">🏆 {view.ranking[0].name} remporte la partie !</h2>
          <ol className="flex flex-col divide-y divide-current/10">
            {view.ranking.map((r) => (
              <li key={r.id} className="flex items-center gap-3 py-2">
                <span className="w-6 text-center font-bold">{r.rank === 1 ? "🏆" : r.rank}</span>
                <span className="font-medium">{r.name}{r.id === view.meId && <span className="ml-1.5 text-xs opacity-60">(toi)</span>}</span>
              </li>
            ))}
          </ol>
          <Link href={`/groupes/${groupId}`} className="font-medium underline">Retour au groupe</Link>
        </section>
      )}

      {/* La table : qui reste en lice, avec combien de dés. */}
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4" aria-label="Joueurs">
        {view.players.map((p) => (
          <li
            key={p.id}
            className={`rounded-xl border px-3 py-2 ${p.isTurn ? "border-violet-600 bg-violet-500/10" : "border-current/10"} ${p.alive ? "" : "opacity-40"}`}
          >
            <p className="truncate font-medium">
              {p.name}
              {p.id === view.meId && <span className="ml-1 text-xs opacity-60">(toi)</span>}
            </p>
            <p className="text-sm" aria-label={`${p.dice} dés`}>
              {p.alive ? "🎲".repeat(p.dice) : "éliminé"}
            </p>
            {p.isTurn && <p className="text-xs font-medium text-violet-600 dark:text-violet-300">à lui de jouer</p>}
          </li>
        ))}
      </ul>

      {view.phase === "bidding" && (
        <section className={`${card} flex flex-col gap-1`}>
          <p className="text-sm opacity-60">Annonce en cours</p>
          {view.bid ? (
            <p className="text-2xl font-bold">
              {faceWord(view.bid.qty, view.bid.face)} <span className="text-base font-medium opacity-60">par {nameOf(view.bid.by)}</span>
            </p>
          ) : (
            <p className="text-lg">Aucune : {nameOf(view.turnId ?? "")} ouvre la manche.</p>
          )}
          <p className="text-xs opacity-60">Les ★ (1) sont des jokers : ils comptent pour toutes les faces.</p>
        </section>
      )}

      {view.isPlayer && me?.alive && (
        <section className={card} aria-label="Tes dés">
          <h2 className="mb-2 font-semibold">Tes dés <span className="text-sm font-normal opacity-60">(secrets)</span></h2>
          <div className="flex flex-wrap gap-2">
            {view.myHand.map((d, i) => (
              <Die key={i} value={d} hot={view.bid ? d === view.bid.face || d === 1 : false} />
            ))}
          </div>
        </section>
      )}

      {view.isPlayer && me && !me.alive && view.phase !== "over" && (
        <p className={card}>Tu es éliminé. Tu peux continuer à suivre la partie.</p>
      )}

      {myTurn && <BidPanel key={`${view.round}-${view.version}`} view={view} send={send} busy={pending} />}

      {view.phase === "bidding" && !myTurn && (
        <p className={card} aria-live="polite">
          En attente de <strong>{nameOf(view.turnId ?? "")}</strong>…
        </p>
      )}

      {view.reveal && view.phase !== "bidding" && <RevealPanel view={view} nameOf={nameOf} />}

      {view.phase === "reveal" && (view.players.find((p) => p.id === view.meId)?.alive || view.meId === view.hostId) && (
        <button type="button" className={primary} disabled={pending} onClick={() => send({ type: "next" })}>
          Manche suivante
        </button>
      )}

      {view.log.length > 0 && (
        <section className={card}>
          <h2 className="mb-2 font-semibold">Journal</h2>
          <ul className="flex flex-col gap-1 text-sm">
            {[...view.log].reverse().map((l) => (
              <li key={l.id} className="opacity-80">{l.text}</li>
            ))}
          </ul>
        </section>
      )}

      {view.canKick && view.phase === "bidding" && (
        <section className={`${card} flex flex-col gap-3`}>
          <h2 className="font-semibold">Meneur</h2>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={secondary} disabled={pending} onClick={kick}>
              Retirer {nameOf(view.turnId ?? "")} (absent)
            </button>
            <form action={abandonDiceAction}>
              <input type="hidden" name="matchId" value={matchId} />
              <ConfirmButton className={secondary} message="Abandonner et supprimer cette partie pour tout le monde ?">
                Abandonner
              </ConfirmButton>
            </form>
          </div>
        </section>
      )}
    </div>
  );
}

function BidPanel({ view, send, busy }: { view: DiceView; send: (a: Action) => void; busy: boolean }) {
  const start = minimalRaise(view.bid, view.totalDice);
  const [qty, setQty] = useState(start?.qty ?? view.bid?.qty ?? 1);
  const [face, setFace] = useState(start?.face ?? view.bid?.face ?? 2);
  const valid = isValidBid(view.bid, qty, face, view.totalDice);

  return (
    <section className={`${card} flex flex-col gap-4 border-violet-600`} aria-label="À toi de jouer">
      <h2 className="text-lg font-bold">À toi de jouer !</h2>

      <div className="flex items-center justify-center gap-4">
        <button type="button" className={secondary} aria-label="Moins de dés" disabled={qty <= 1} onClick={() => setQty(qty - 1)}>−</button>
        <span className="min-w-16 text-center text-3xl font-bold" aria-live="polite">{qty}</span>
        <button type="button" className={secondary} aria-label="Plus de dés" disabled={qty >= view.totalDice} onClick={() => setQty(qty + 1)}>+</button>
      </div>

      <div className="flex justify-center gap-2" role="radiogroup" aria-label="Face annoncée">
        {FACES.map((f) => (
          <button
            key={f}
            type="button"
            role="radio"
            aria-checked={face === f}
            aria-label={`face ${f}`}
            onClick={() => setFace(f)}
            className={`grid size-12 place-items-center rounded-xl border-2 text-xl font-bold ${face === f ? "border-violet-600 bg-violet-600 text-white" : "border-current/25"}`}
          >
            {f}
          </button>
        ))}
      </div>

      <p className="text-center text-sm opacity-70">
        {valid ? `Tu annonces ${faceWord(qty, face)}.` : view.bid ? `Il faut surenchérir sur ${faceWord(view.bid.qty, view.bid.face)} : plus de dés, ou autant avec une face plus haute.` : "Choisis une annonce."}
      </p>

      <button type="button" className={primary} disabled={busy || !valid} onClick={() => send({ type: "bid", qty, face })}>
        Annoncer {valid ? faceWord(qty, face) : ""}
      </button>
      {view.bid && (
        <button type="button" className={danger} disabled={busy} onClick={() => send({ type: "challenge" })}>
          Menteur ! ({faceWord(view.bid.qty, view.bid.face)})
        </button>
      )}
    </section>
  );
}

function RevealPanel({ view, nameOf }: { view: DiceView; nameOf: (id: string) => string }) {
  const r = view.reveal!;
  return (
    <section className={`${card} flex flex-col gap-3`} aria-label="Dévoilement">
      <h2 className="font-semibold">🎲 Dévoilement</h2>
      <p>
        {nameOf(r.challenger)} a crié « Menteur ! » sur <strong>{faceWord(r.bid.qty, r.bid.face)}</strong> ({nameOf(r.bidder)}).
        Il y en avait <strong>{r.count}</strong> : <strong>{nameOf(r.loser)}</strong> perd un dé
        {view.players.find((p) => p.id === r.loser && !p.alive) ? " et est éliminé" : ""}.
      </p>
      <ul className="flex flex-col gap-2">
        {Object.entries(r.hands).map(([id, hand]) => (
          <li key={id} className="flex flex-col gap-1">
            <span className="text-sm font-medium">{nameOf(id)}</span>
            <span className="flex flex-wrap gap-2">
              {hand.map((d, i) => (
                <Die key={i} value={d} hot={d === r.bid.face || d === 1} dim={!(d === r.bid.face || d === 1)} />
              ))}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
