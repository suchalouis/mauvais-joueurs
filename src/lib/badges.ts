/**
 * Badges d'un joueur : calculés à partir de son historique de parties terminées, sans table dédiée.
 * Rien n'est stocké : si une règle change, les badges se recalculent tout seuls.
 */
import { GAMES } from "../games/catalog";

export interface PlayedMatch {
  gameSlug: string;
  finishedAt: Date;
  /** Rang 1 à la fin de la partie. */
  won: boolean;
  /** Rôle tenu au loup-garou (pour les badges de camp), sinon null. */
  role?: string | null;
}

export interface BadgeStatus {
  id: string;
  icon: string;
  name: string;
  description: string;
  earned: boolean;
  /** Avancement vers le badge (plafonné à `target`). */
  progress: { current: number; target: number };
  /** Date de l'événement qui a débloqué le badge (absente pour les titres de saison). */
  earnedAt: Date | null;
}

interface Rule {
  id: string;
  icon: string;
  name: string;
  description: string;
  target: number;
  /** Dates (ordre chronologique) auxquelles l'avancement a progressé : la `target`-ième est la date d'obtention. */
  events: (ctx: Context) => Date[];
  /** Avancement actuel quand il ne se déduit pas du nombre d'événements. */
  current?: (ctx: Context) => number;
}

interface Context {
  matches: PlayedMatch[];
  seasonTitles: string[];
}

const byDate = (a: PlayedMatch, b: PlayedMatch) => a.finishedAt.getTime() - b.finishedAt.getTime();

/** Dates de la 1re, 2e… victoire consécutive : la série en cours se remet à zéro à chaque défaite. */
function streakDates(matches: PlayedMatch[]) {
  const best: { length: number; reachedAt: Map<number, Date> } = { length: 0, reachedAt: new Map() };
  let run = 0;
  for (const m of matches) {
    run = m.won ? run + 1 : 0;
    if (run > best.length) {
      best.length = run;
      best.reachedAt.set(run, m.finishedAt);
    }
  }
  return best;
}

/** Une date par nouveau jeu essayé, dans l'ordre. */
function firstPlayPerGame(matches: PlayedMatch[]): Date[] {
  const seen = new Set<string>();
  const dates: Date[] = [];
  for (const m of matches) {
    if (!seen.has(m.gameSlug)) {
      seen.add(m.gameSlug);
      dates.push(m.finishedAt);
    }
  }
  return dates;
}

const MASTER_BADGES: Record<string, { icon: string; name: string }> = {
  tarot: { icon: "🎴", name: "Maître du tarot" },
  "skull-king": { icon: "🏴‍☠️", name: "Capitaine pirate" },
  "loup-garou": { icon: "🐺", name: "Chef de meute" },
  "des-menteurs": { icon: "🤥", name: "Roi du bluff" },
};

const dates = (ms: PlayedMatch[]) => ms.map((m) => m.finishedAt);

const RULES: Rule[] = [
  { id: "first-game", icon: "🎲", name: "Première partie", description: "Terminer une partie.", target: 1, events: (c) => dates(c.matches) },
  { id: "regular", icon: "🪑", name: "Habitué", description: "Terminer 10 parties.", target: 10, events: (c) => dates(c.matches) },
  { id: "veteran", icon: "🎖️", name: "Vétéran", description: "Terminer 50 parties.", target: 50, events: (c) => dates(c.matches) },
  { id: "first-win", icon: "🏆", name: "Première victoire", description: "Gagner une partie.", target: 1, events: (c) => dates(c.matches.filter((m) => m.won)) },
  { id: "winner", icon: "🥇", name: "Gagnant", description: "Gagner 10 parties.", target: 10, events: (c) => dates(c.matches.filter((m) => m.won)) },
  {
    id: "streak",
    icon: "🔥",
    name: "En feu",
    description: "Gagner 3 parties de suite, tous jeux confondus.",
    target: 3,
    events: (c) => {
      const { reachedAt } = streakDates(c.matches);
      return [1, 2, 3].flatMap((n) => (reachedAt.has(n) ? [reachedAt.get(n)!] : []));
    },
    current: (c) => streakDates(c.matches).length,
  },
  {
    id: "all-rounder",
    icon: "🃏",
    name: "Touche-à-tout",
    description: `Jouer à chacun des ${GAMES.length} jeux.`,
    target: GAMES.length,
    events: (c) => firstPlayPerGame(c.matches),
  },
  ...GAMES.filter((g) => MASTER_BADGES[g.slug]).map<Rule>((g) => ({
    id: `master-${g.slug}`,
    icon: MASTER_BADGES[g.slug].icon,
    name: MASTER_BADGES[g.slug].name,
    description: `Gagner 5 parties de ${g.name}.`,
    target: 5,
    events: (c) => dates(c.matches.filter((m) => m.gameSlug === g.slug && m.won)),
  })),
  {
    id: "sly-wolf",
    icon: "🌕",
    name: "Loup rusé",
    description: "Gagner au loup-garou dans le camp des loups.",
    target: 1,
    events: (c) => dates(c.matches.filter((m) => m.won && m.role === "loup")),
  },
  {
    id: "season-champion",
    icon: "👑",
    name: "Champion de saison",
    description: "Terminer une saison en tête du classement d'un groupe.",
    target: 1,
    events: () => [],
    current: (c) => c.seasonTitles.length,
  },
];

/**
 * Tous les badges avec leur état, dans un ordre stable (débloqués en premier côté affichage).
 * `seasonTitles` : clés des saisons terminées que le joueur a remportées.
 */
export function computeBadges(history: PlayedMatch[], seasonTitles: string[] = []): BadgeStatus[] {
  const ctx: Context = { matches: [...history].sort(byDate), seasonTitles };

  return RULES.map((rule) => {
    const events = rule.events(ctx);
    const current = Math.min(rule.current ? rule.current(ctx) : events.length, rule.target);
    const earned = current >= rule.target;
    return {
      id: rule.id,
      icon: rule.icon,
      name: rule.name,
      description: rule.description,
      earned,
      progress: { current, target: rule.target },
      earnedAt: earned ? (events[rule.target - 1] ?? null) : null,
    };
  });
}
