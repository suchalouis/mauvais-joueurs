import { seasonLabel } from "@/lib/seasons";
import type { BadgeStatus } from "@/lib/badges";

export function BadgeSection({ badges, seasonTitles }: { badges: BadgeStatus[]; seasonTitles: string[] }) {
  const earned = badges.filter((b) => b.earned);
  const locked = badges.filter((b) => !b.earned);

  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold">
        Badges <span className="text-sm font-normal opacity-60">{earned.length} sur {badges.length}</span>
      </h2>

      {earned.length > 0 && (
        <ul className="grid gap-3 sm:grid-cols-2">
          {earned.map((b) => (
            <li key={b.id} className="flex items-start gap-3 rounded-xl border border-amber-500/40 bg-amber-500/5 p-4">
              <span className="text-3xl" aria-hidden>{b.icon}</span>
              <span>
                <span className="block font-semibold">{b.name}</span>
                <span className="block text-sm opacity-70">{b.description}</span>
                {b.id === "season-champion" ? (
                  <span className="mt-1 block text-xs opacity-60">{seasonTitles.map(seasonLabel).join(", ")}</span>
                ) : (
                  b.earnedAt && (
                    <span className="mt-1 block text-xs opacity-60">
                      Obtenu le {b.earnedAt.toLocaleDateString("fr-FR", { dateStyle: "long" })}
                    </span>
                  )
                )}
              </span>
            </li>
          ))}
        </ul>
      )}

      {locked.length > 0 && (
        <>
          <h3 className="mt-2 text-sm font-medium opacity-70">À débloquer</h3>
          <ul className="grid gap-3 sm:grid-cols-2">
            {locked.map((b) => (
              <li key={b.id} className="flex items-start gap-3 rounded-xl border border-current/10 p-4">
                <span className="text-3xl opacity-30 grayscale" aria-hidden>{b.icon}</span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{b.name}</span>
                  <span className="block text-sm opacity-70">{b.description}</span>
                  {b.progress.target > 1 && (
                    <span className="mt-2 flex items-center gap-2">
                      <span
                        role="progressbar"
                        aria-label={`Avancement : ${b.name}`}
                        aria-valuenow={b.progress.current}
                        aria-valuemin={0}
                        aria-valuemax={b.progress.target}
                        className="h-2 flex-1 overflow-hidden rounded-full bg-current/15"
                      >
                        <span className="block h-full rounded-full bg-violet-600" style={{ width: `${(b.progress.current / b.progress.target) * 100}%` }} />
                      </span>
                      <span className="font-mono text-xs opacity-60">{b.progress.current}/{b.progress.target}</span>
                    </span>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
