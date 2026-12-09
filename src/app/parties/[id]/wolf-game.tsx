"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { ConfirmButton } from "../../groupes/forms";
import { abandonWolfAction, wolfActAction, wolfForceAction } from "../loup-garou-actions";
import {
  ROLE_HELP,
  ROLE_TITLES,
  type Action,
  type DeathCause,
  type Prompt,
  type Role,
  type WolfView,
} from "@/games/loup-garou/engine";

const POLL_MS = 2500;

const primary =
  "rounded-lg bg-violet-600 px-4 py-3 font-semibold text-white transition hover:bg-violet-700 disabled:opacity-50";
const secondary = "rounded-lg border border-current/20 px-4 py-2.5 text-sm font-medium hover:bg-current/5 disabled:opacity-50";
const card = "rounded-xl border border-current/10 p-4";

const CAUSE: Record<DeathCause, string> = {
  loups: "dévoré par les loups",
  poison: "empoisonné",
  vote: "éliminé par le village",
  chasseur: "abattu par le chasseur",
  chagrin: "mort de chagrin",
};

const ROLE_ICON: Record<Role, string> = {
  villageois: "🧑‍🌾",
  loup: "🐺",
  voyante: "🔮",
  sorciere: "🧪",
  chasseur: "🏹",
  cupidon: "💘",
};

/**
 * Garde l'écran allumé tant que `active` : un téléphone qui se met en veille en pleine nuit ferait
 * rater son tour au joueur. Le verrou saute quand l'onglet passe en arrière-plan : on le reprend au retour.
 */
function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let stopped = false;
    const acquire = async () => {
      if (document.hidden || lock) return;
      try {
        const sentinel = await navigator.wakeLock.request("screen");
        if (stopped) return void sentinel.release();
        lock = sentinel;
        sentinel.addEventListener("release", () => {
          if (lock === sentinel) lock = null;
        });
      } catch {
        // Refusé (économie d'énergie…) : le jeu continue, l'écran pourra s'éteindre.
      }
    };
    void acquire();
    document.addEventListener("visibilitychange", acquire);
    return () => {
      stopped = true;
      document.removeEventListener("visibilitychange", acquire);
      void lock?.release();
    };
  }, [active]);
}

function speak(lines: string[]) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  const synth = window.speechSynthesis;
  synth.cancel();
  const voice = synth.getVoices().find((v) => v.lang.toLowerCase().startsWith("fr"));
  for (const line of lines) {
    const u = new SpeechSynthesisUtterance(line);
    u.lang = "fr-FR";
    if (voice) u.voice = voice;
    u.rate = 0.92;
    synth.speak(u);
  }
}

export function WolfGame({
  matchId,
  initial,
  groupId,
  groupName,
}: {
  matchId: string;
  initial: WolfView;
  groupId: string;
  groupName: string;
}) {
  const [view, setView] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [gone, setGone] = useState(false);
  const [pending, startTransition] = useTransition();
  const [voice, setVoice] = useState(false);
  const versionRef = useRef(initial.version);
  const spokenRef = useRef(initial.say.id);

  useWakeLock(view.phase !== "over");

  const apply = useCallback((next: WolfView) => {
    setView((prev) => (next.version >= prev.version ? next : prev));
  }, []);

  useEffect(() => {
    versionRef.current = view.version;
  }, [view.version]);

  // Sondage léger : le serveur répond « inchangé » tant que rien n'a bougé.
  useEffect(() => {
    if (view.phase === "over") return;
    let stopped = false;
    const poll = async () => {
      if (document.hidden) return;
      try {
        const res = await fetch(`/api/parties/${matchId}/loup-garou?v=${versionRef.current}`, { cache: "no-store" });
        if (res.status === 404) return void (!stopped && setGone(true));
        if (!res.ok || !res.headers.get("content-type")?.includes("json")) return;
        const data = (await res.json()) as { unchanged: boolean; view?: WolfView };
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

  // Voix du narrateur : seulement sur le téléphone du meneur, à chaque nouvelle transition.
  const sayId = view.say.id;
  const sayLines = view.say.lines;
  const isHost = view.viewer.isHost;
  useEffect(() => {
    if (!isHost || !voice || sayId <= spokenRef.current) return;
    spokenRef.current = sayId;
    speak(sayLines);
  }, [sayId, sayLines, isHost, voice]);

  const toggleVoice = () => {
    // Un premier son déclenché par un geste est nécessaire sur iPhone.
    if (!voice) speak(["Voix du narrateur activée."]);
    else window.speechSynthesis?.cancel();
    spokenRef.current = view.say.id;
    setVoice(!voice);
  };

  const send = (action: Action) => {
    setError(null);
    startTransition(async () => {
      const r = await wolfActAction(matchId, action);
      if ("error" in r) setError(r.error);
      else apply(r.view);
    });
  };

  const force = () => {
    if (!confirm("Débloquer la partie ? L'étape en cours sera validée avec ce qui a déjà été saisi.")) return;
    setError(null);
    startTransition(async () => {
      const r = await wolfForceAction(matchId);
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

  const { viewer, players } = view;
  const nameOf = (id: string) => players.find((p) => p.id === id)?.name ?? "?";
  const over = view.phase === "over";

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <Link href={`/groupes/${groupId}`} className="text-sm opacity-70 hover:underline">← {groupName}</Link>
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-bold">Loup-garou</h1>
          <PhaseChip view={view} />
        </div>
      </div>

      {error && (
        <p role="alert" className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-600 dark:text-red-400">{error}</p>
      )}

      {over && <GameOver view={view} nameOf={nameOf} groupId={groupId} />}

      {viewer.isPlayer && <RoleCard view={view} nameOf={nameOf} />}

      {!over && viewer.isPlayer && view.prompt && (
        <PromptPanel key={`${view.phase}-${view.night}-${view.prompt.kind}`} prompt={view.prompt} view={view} nameOf={nameOf} send={send} busy={pending} />
      )}

      {!over && viewer.isPlayer && !view.prompt && <Waiting view={view} />}

      {!over && !viewer.isPlayer && !viewer.isHost && (
        <p className={card}>Tu suis la partie en spectateur : tu vois ce que tout le village voit.</p>
      )}

      {view.seen.length > 0 && (
        <section className={card}>
          <h2 className="mb-2 font-semibold">🔮 Tes découvertes</h2>
          <ul className="flex flex-col gap-1 text-sm">
            {view.seen.map((s) => (
              <li key={s.night}>
                Nuit {s.night} : <strong>{nameOf(s.target)}</strong> est {ROLE_TITLES[s.role].toLowerCase()}.
              </li>
            ))}
          </ul>
        </section>
      )}

      {viewer.isHost && !over && (
        <HostPanel view={view} voice={voice} onVoice={toggleVoice} onForce={force} busy={pending} nameOf={nameOf} matchId={matchId} />
      )}

      <PlayerList view={view} />
      <History view={view} />
    </div>
  );
}

// ───────────────────────── Morceaux d'écran ─────────────────────────

function PhaseChip({ view }: { view: WolfView }) {
  const label =
    view.phase === "reveal" ? "Distribution des rôles"
    : view.phase === "night" ? `Nuit ${view.night}`
    : view.phase === "hunter" ? "Le chasseur tire"
    : view.phase === "day" ? `Jour ${view.night}`
    : "Terminée";
  const tone =
    view.phase === "over" ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
    : view.phase === "night" ? "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300"
    : "bg-amber-500/15 text-amber-700 dark:text-amber-300";
  return <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${tone}`}>{label}</span>;
}

function RoleCard({ view, nameOf }: { view: WolfView; nameOf: (id: string) => string }) {
  const [shown, setShown] = useState(false);
  const { role, alive, loverId } = view.viewer;
  if (!role) return null;
  const mates = role === "loup" ? view.players.filter((p) => p.role === "loup" && p.id !== view.viewer.id) : [];

  return (
    <section className={card}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-semibold">Ton rôle</h2>
        <button type="button" onClick={() => setShown(!shown)} className={secondary} aria-expanded={shown}>
          {shown ? "Cacher" : "Afficher mon rôle"}
        </button>
      </div>
      {shown ? (
        <div className="mt-3 flex flex-col gap-2">
          <p className="text-2xl font-bold">{ROLE_ICON[role]} {ROLE_TITLES[role]}</p>
          <p className="text-sm opacity-80">{ROLE_HELP[role]}</p>
          {mates.length > 0 && <p className="text-sm">🐺 Tes complices : <strong>{mates.map((m) => m.name).join(", ")}</strong></p>}
          {loverId && <p className="text-sm">💘 Tu es amoureux de <strong>{nameOf(loverId)}</strong>. Si l&apos;un de vous meurt, l&apos;autre aussi.</p>}
        </div>
      ) : (
        <p className="mt-2 text-sm opacity-60">Caché pour que tes voisins ne le voient pas.</p>
      )}
      {!alive && <p className="mt-3 rounded-lg bg-current/5 p-3 text-sm">☠️ Tu es mort. Tu peux suivre la partie, sans parler ni voter.</p>}
    </section>
  );
}

function Waiting({ view }: { view: WolfView }) {
  const { alive } = view.viewer;
  if (view.phase === "reveal") {
    return <p className={card}>✅ C&apos;est noté. On attend que tout le monde ait vu son rôle.</p>;
  }
  if (view.phase === "night") {
    return (
      <section className="rounded-xl bg-indigo-950 p-5 text-indigo-100">
        <p className="text-lg font-semibold">🌙 C&apos;est la nuit</p>
        <p className="mt-1 text-sm opacity-80">Ferme les yeux et reste silencieux. Ton téléphone s&apos;allumera si c&apos;est ton tour d&apos;agir.</p>
      </section>
    );
  }
  if (view.phase === "hunter") return <p className={card}>🏹 Le chasseur va tirer sa dernière balle…</p>;
  if (view.phase === "day") {
    return <p className={card}>{alive ? "✅ Ton vote est enregistré. On attend les autres." : "☠️ Les morts ne votent pas."}</p>;
  }
  return null;
}

function Targets({
  ids,
  view,
  selected,
  onPick,
  tag,
}: {
  ids: string[];
  view: WolfView;
  selected: string[];
  onPick: (id: string) => void;
  tag?: (id: string) => string | null;
}) {
  return (
    <ul className="grid gap-2 sm:grid-cols-2">
      {ids.map((id) => {
        const p = view.players.find((x) => x.id === id);
        const on = selected.includes(id);
        const extra = tag?.(id);
        return (
          <li key={id}>
            <button
              type="button"
              aria-pressed={on}
              onClick={() => onPick(id)}
              className={`flex w-full items-center justify-between gap-2 rounded-xl border px-4 py-3 text-left font-medium transition ${on ? "border-violet-600 bg-violet-500/15" : "border-current/10 hover:bg-current/5"}`}
            >
              <span>{p?.name ?? "?"}</span>
              {extra && <span className="text-xs font-normal opacity-70">{extra}</span>}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function PromptPanel({
  prompt,
  view,
  nameOf,
  send,
  busy,
}: {
  prompt: Prompt;
  view: WolfView;
  nameOf: (id: string) => string;
  send: (a: Action) => void;
  busy: boolean;
}) {
  const [picked, setPicked] = useState<string[]>([]);
  const [poisoning, setPoisoning] = useState(false);
  const one = (id: string) => setPicked([id]);
  const target = picked[0];

  const frame = (title: string, intro: string, body: React.ReactNode) => (
    <section className="flex flex-col gap-3 rounded-xl border-2 border-violet-600/60 bg-violet-500/5 p-4" aria-live="polite">
      <div>
        <h2 className="text-lg font-bold">{title}</h2>
        <p className="text-sm opacity-80">{intro}</p>
      </div>
      {body}
    </section>
  );

  switch (prompt.kind) {
    case "ready":
      return frame("Prêt ?", "Affiche ton rôle ci-dessus, mémorise-le, puis valide.", (
        <button type="button" className={primary} disabled={busy} onClick={() => send({ type: "ready" })}>
          J&apos;ai vu mon rôle
        </button>
      ));

    case "cupidon": {
      const toggle = (id: string) =>
        setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length >= 2 ? [p[1], id] : [...p, id]));
      return frame("💘 Cupidon", "Désigne les deux joueurs qui tomberont amoureux (tu peux te choisir).", (
        <>
          <Targets ids={prompt.targets} view={view} selected={picked} onPick={toggle} />
          <button type="button" className={primary} disabled={busy || picked.length !== 2} onClick={() => send({ type: "cupidon", a: picked[0], b: picked[1] })}>
            {picked.length === 2 ? `Lier ${nameOf(picked[0])} et ${nameOf(picked[1])}` : "Choisis deux joueurs"}
          </button>
        </>
      ));
    }

    case "voyante":
      return frame("🔮 Voyante", "Choisis le joueur dont tu veux connaître le rôle. Le résultat restera affiché dans « Tes découvertes ».", (
        <>
          <Targets ids={prompt.targets} view={view} selected={picked} onPick={one} />
          <button type="button" className={primary} disabled={busy || !target} onClick={() => send({ type: "voyante", target })}>
            {target ? `Espionner ${nameOf(target)}` : "Choisis un joueur"}
          </button>
        </>
      ));

    case "loup": {
      const votes = Object.entries(prompt.votes);
      const wolves = view.players.filter((p) => p.role === "loup" && p.alive);
      const tag = (id: string) => {
        const who = votes.filter(([, t]) => t === id).map(([w]) => nameOf(w));
        return who.length ? `visé par ${who.join(", ")}` : null;
      };
      const waitingFor = wolves.filter((w) => !prompt.votes[w.id]);
      return frame("🐺 Loups-garous", "Mettez-vous d'accord, en silence, sur la victime : chaque loup désigne la même personne.", (
        <>
          <Targets ids={prompt.targets} view={view} selected={target ? [target] : prompt.mine ? [prompt.mine] : []} onPick={one} tag={tag} />
          <button type="button" className={primary} disabled={busy || !target} onClick={() => send({ type: "loup", target })}>
            {target ? `Dévorer ${nameOf(target)}` : prompt.mine ? `Ton choix : ${nameOf(prompt.mine)}` : "Choisis une victime"}
          </button>
          {prompt.mine && (
            <p className="text-sm opacity-80">
              {waitingFor.length > 0
                ? `En attente de : ${waitingFor.map((w) => w.name).join(", ")}.`
                : "Vous n'êtes pas d'accord : changez de cible jusqu'à désigner la même personne."}
            </p>
          )}
        </>
      ));
    }

    case "sorciere": {
      return frame("🧪 Sorcière", prompt.victim ? `Cette nuit, les loups ont attaqué ${nameOf(prompt.victim)}.` : "Les loups n'ont attaqué personne cette nuit.", (
        <>
          {prompt.victim && prompt.canSave && (
            <button type="button" className={primary} disabled={busy} onClick={() => send({ type: "sorciere", save: true })}>
              Sauver {nameOf(prompt.victim)} (potion de vie)
            </button>
          )}
          {prompt.victim && !prompt.canSave && <p className="text-sm opacity-70">Ta potion de vie est déjà utilisée.</p>}
          {prompt.canPoison ? (
            poisoning ? (
              <>
                <Targets ids={prompt.targets} view={view} selected={picked} onPick={one} />
                <button type="button" className={primary} disabled={busy || !target} onClick={() => send({ type: "sorciere", poison: target })}>
                  {target ? `Empoisonner ${nameOf(target)}` : "Choisis une cible"}
                </button>
              </>
            ) : (
              <button type="button" className={secondary} onClick={() => setPoisoning(true)}>Utiliser la potion de mort…</button>
            )
          ) : (
            <p className="text-sm opacity-70">Ta potion de mort est déjà utilisée.</p>
          )}
          <button type="button" className={secondary} disabled={busy} onClick={() => send({ type: "sorciere" })}>
            Ne rien faire
          </button>
        </>
      ));
    }

    case "chasseur":
      return frame("🏹 Dernière balle", "Tu es mort, mais tu emportes un joueur avec toi. Qui visez-vous ?", (
        <>
          <Targets ids={prompt.targets} view={view} selected={picked} onPick={one} />
          <button type="button" className={primary} disabled={busy || !target} onClick={() => send({ type: "chasseur", target })}>
            {target ? `Tirer sur ${nameOf(target)}` : "Choisis une cible"}
          </button>
        </>
      ));

    case "vote":
      return frame("🗳️ Vote du village", `Qui éliminer ? ${prompt.cast}/${prompt.total} ont déjà voté. Tu peux changer ton vote tant que tout le monde n'a pas voté.`, (
        <>
          <Targets ids={prompt.targets} view={view} selected={target ? [target] : prompt.mine ? [prompt.mine] : []} onPick={one} />
          <button type="button" className={primary} disabled={busy || !target} onClick={() => send({ type: "vote", target })}>
            {target ? `Voter contre ${nameOf(target)}` : prompt.mine ? `Ton vote : ${nameOf(prompt.mine)}` : "Choisis un joueur"}
          </button>
        </>
      ));
  }
}

function HostPanel({
  view,
  voice,
  onVoice,
  onForce,
  busy,
  nameOf,
  matchId,
}: {
  view: WolfView;
  voice: boolean;
  onVoice: () => void;
  onForce: () => void;
  busy: boolean;
  nameOf: (id: string) => string;
  matchId: string;
}) {
  const lines = view.say.lines;
  return (
    <section className="flex flex-col gap-3 rounded-xl border border-amber-500/40 bg-amber-500/5 p-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-semibold">🎙️ Meneur</h2>
        <button type="button" className={secondary} onClick={onVoice} aria-pressed={voice}>
          {voice ? "🔊 Voix activée" : "🔇 Activer la voix"}
        </button>
      </div>

      <div aria-live="polite" className="flex flex-col gap-1 rounded-lg bg-current/5 p-3 text-sm">
        <p className="text-xs font-medium uppercase opacity-60">À lire à voix haute</p>
        {lines.map((l, i) => <p key={i}>{l}</p>)}
        <button type="button" className="mt-1 self-start text-xs font-medium underline" onClick={() => speak(lines)}>
          🔊 Réécouter
        </button>
      </div>

      {view.waiting && (
        <p className="text-sm">
          <span className="opacity-70">En attente : </span>
          <strong>{view.waiting.label}</strong>
          {view.waiting.ids.length > 0 && ` (${view.waiting.ids.map(nameOf).join(", ")})`}
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        <button type="button" className={secondary} disabled={busy} onClick={onForce}>
          Débloquer / passer l&apos;étape
        </button>
        <form action={abandonWolfAction}>
          <input type="hidden" name="matchId" value={matchId} />
          <ConfirmButton className={secondary} message="Abandonner et supprimer cette partie pour tout le monde ?">
            Abandonner
          </ConfirmButton>
        </form>
      </div>
      {!view.viewer.isPlayer && <p className="text-xs opacity-60">Tu ne joues pas : tu vois tous les rôles dans la liste ci-dessous.</p>}
    </section>
  );
}

function GameOver({ view, nameOf, groupId }: { view: WolfView; nameOf: (id: string) => string; groupId: string }) {
  const title =
    view.winner === "village" ? "🏆 Victoire des villageois !"
    : view.winner === "loups" ? "🐺 Victoire des loups-garous !"
    : view.winner === "amoureux" ? "💘 Victoire des amoureux !"
    : "Match nul";
  return (
    <section className="flex flex-col gap-2 rounded-xl bg-emerald-500/10 p-4">
      <h2 className="text-xl font-bold">{title}</h2>
      {view.winners.length > 0 && <p className="text-sm">Vainqueurs : {view.winners.map(nameOf).join(", ")}.</p>}
      {view.lovers && <p className="text-sm">💘 Les amoureux : {view.lovers.map(nameOf).join(" et ")}.</p>}
      <p className="text-sm opacity-80">Les points de progression sont ajoutés au classement du groupe.</p>
      <Link href={`/groupes/${groupId}/classement`} className="self-start text-sm font-medium underline">Voir le classement</Link>
    </section>
  );
}

function PlayerList({ view }: { view: WolfView }) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="font-semibold">Joueurs ({view.players.filter((p) => p.alive).length} en vie)</h2>
      <ul className="flex flex-col divide-y divide-current/10 rounded-xl border border-current/10">
        {view.players.map((p) => (
          <li key={p.id} className={`flex items-center justify-between gap-3 px-4 py-2.5 ${p.alive ? "" : "opacity-60"}`}>
            <span className={p.alive ? "font-medium" : "line-through"}>
              {p.name}
              {p.id === view.viewer.id && <span className="ml-2 text-xs opacity-60">(toi)</span>}
            </span>
            <span className="text-right text-xs">
              {p.role && <span>{ROLE_ICON[p.role]} {ROLE_TITLES[p.role]}</span>}
              {p.cause && <span className="block opacity-70">{CAUSE[p.cause]}</span>}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function History({ view }: { view: WolfView }) {
  if (view.log.length === 0) return null;
  const entries = [...view.log].reverse();
  return (
    <section className="flex flex-col gap-2">
      <h2 className="font-semibold">Dernières nouvelles</h2>
      <ul className="flex flex-col gap-1.5 text-sm">
        {entries.map((e, i) => (
          <li key={entries.length - i} className="rounded-lg bg-current/5 px-3 py-2">
            <span className="mr-2 text-xs opacity-60">{e.night === 0 ? "—" : `Nuit ${e.night}`}</span>
            {e.text}
          </li>
        ))}
      </ul>
    </section>
  );
}
