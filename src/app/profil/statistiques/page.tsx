import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentPlayer } from "@/lib/player";
import { getPlayerStats } from "@/lib/stats";
import { MIN_SAMPLE, type Rivalry } from "@/lib/player-stats";
import { getGame } from "@/games/catalog";
import { ROLE_TITLES, type Role } from "@/games/loup-garou/engine";
import { ProgressChart } from "./progress-chart";

const roleName = (r: string) => ROLE_TITLES[r as Role] ?? r;
const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? "s" : ""}`;

function Tile({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-xl border border-current/10 p-4">
      <p className="text-sm opacity-60">{label}</p>
      <p className="text-2xl font-bold">{value}</p>
      {hint && <p className="text-xs opacity-60">{hint}</p>}
    </div>
  );
}

function Duel({ title, v, tone }: { title: string; v: Rivalry | null; tone: string }) {
  return (
    <div className="rounded-xl border border-current/10 p-4">
      <p className="text-sm opacity-60">{title}</p>
      {v ? (
        <>
          <p className={`text-lg font-bold ${tone}`}>{v.name}</p>
          <p className="text-xs opacity-60">
            {plural(v.shared, "partie")} ensemble : devant {v.ahead} fois, derrière {v.behind}
          </p>
        </>
      ) : (
        <p className="text-sm opacity-60">Pas assez de parties ({MIN_SAMPLE} minimum avec le même joueur).</p>
      )}
    </div>
  );
}

async function Content() {
  const player = await getCurrentPlayer();
  if (!player) redirect("/auth/sign-in?redirectTo=/profil/statistiques");
  const s = await getPlayerStats(player.id);

  if (s.played === 0) {
    return (
      <p className="rounded-xl border border-dashed border-current/20 p-6 text-center opacity-60">
        Tes statistiques apparaîtront ici après ta première partie terminée.
      </p>
    );
  }

  return (
    <>
      <section className="grid grid-cols-2 gap-3">
        <Tile label="Parties" value={String(s.played)} />
        <Tile label="Victoires" value={`${s.won}`} hint={`${s.winRate} % de réussite`} />
        <Tile label="Série en cours" value={plural(s.currentStreak, "victoire")} hint={`Record : ${s.bestStreak}`} />
        <Tile
          label="Meilleur jeu"
          value={s.bestGame ? (getGame(s.bestGame.gameSlug)?.name ?? s.bestGame.gameSlug) : "–"}
          hint={s.bestGame ? `${s.bestGame.winRate} % sur ${plural(s.bestGame.played, "partie")}` : `Il faut ${MIN_SAMPLE} parties au même jeu`}
        />
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-semibold">Progression</h2>
        <ProgressChart points={s.series.map((p) => ({ at: p.at.toISOString(), total: p.total }))} />
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-semibold">Par jeu</h2>
        <ul className="flex flex-col divide-y divide-current/10 rounded-xl border border-current/10">
          {s.byGame.map((g) => (
            <li key={g.gameSlug} className="flex items-center justify-between gap-3 px-4 py-3">
              <span>
                <span className="font-medium">{getGame(g.gameSlug)?.name ?? g.gameSlug}</span>
                <span className="block text-xs opacity-60">
                  {plural(g.played, "partie")} · {plural(g.won, "victoire")}
                </span>
              </span>
              <span className="text-right">
                <span className="font-mono font-bold">{g.winRate} %</span>
                <span className="block text-xs opacity-60">{g.points} pts</span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      {s.byRole.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="font-semibold">Rôles au loup-garou</h2>
          <ul className="flex flex-col divide-y divide-current/10 rounded-xl border border-current/10">
            {s.byRole.map((r) => (
              <li key={r.role} className="flex items-center justify-between gap-3 px-4 py-3">
                <span>
                  <span className="font-medium">{roleName(r.role)}</span>
                  <span className="block text-xs opacity-60">{plural(r.played, "partie")}</span>
                </span>
                <span className="font-mono font-bold">{r.winRate} % de victoires</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {s.rivalries.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="font-semibold">Face-à-face</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <Duel title="Ton souffre-douleur" v={s.favoriteVictim} tone="text-emerald-600 dark:text-emerald-400" />
            <Duel title="Ta bête noire" v={s.nemesis} tone="text-red-600 dark:text-red-400" />
          </div>
          <ul className="flex flex-col divide-y divide-current/10 rounded-xl border border-current/10">
            {s.rivalries.slice(0, 8).map((v) => (
              <li key={v.playerId} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                <span className="font-medium">{v.name}</span>
                <span className="opacity-70">
                  {plural(v.shared, "partie")} · devant {v.ahead}, derrière {v.behind}
                </span>
              </li>
            ))}
          </ul>
          <p className="text-xs opacity-60">« Devant » = mieux classé dans la même partie ; les égalités ne comptent pour personne.</p>
        </section>
      )}
    </>
  );
}

export default function StatsPage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-10">
      <Link href="/profil" className="text-sm opacity-70 hover:underline">← Profil</Link>
      <h1 className="text-2xl font-bold">Mes statistiques</h1>
      <Suspense fallback={<div className="h-64 animate-pulse rounded-xl bg-current/5" />}>
        <Content />
      </Suspense>
    </main>
  );
}
