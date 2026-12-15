/**
 * Catalogue des jeux de l'app. `weight` pondère les points de progression.
 * Ce catalogue sert aussi à remplir la table `games` (voir src/db/seed.ts).
 */
export interface GameMeta {
  slug: string;
  name: string;
  weight: number;
  minPlayers: number;
  maxPlayers: number;
  hasScoreTracking: boolean;
  hasPlayMode: boolean;
  /** Nombre de manches fixé par les règles (absent = illimité). */
  maxRounds?: number;
  /** Sens de jeu autour de la table, pour les jeux où un donneur distribue à chaque manche. */
  playDirection?: "clockwise" | "counterclockwise";
}

export const GAMES: GameMeta[] = [
  { slug: "tarot", name: "Tarot", weight: 3, minPlayers: 3, maxPlayers: 5, hasScoreTracking: true, hasPlayMode: false, playDirection: "counterclockwise" },
  { slug: "skull-king", name: "Skull King", weight: 2, minPlayers: 2, maxPlayers: 8, hasScoreTracking: true, hasPlayMode: false, maxRounds: 10, playDirection: "clockwise" },
  { slug: "loup-garou", name: "Loup-garou", weight: 2, minPlayers: 6, maxPlayers: 18, hasScoreTracking: true, hasPlayMode: true },
  { slug: "des-menteurs", name: "Dés menteurs", weight: 2, minPlayers: 2, maxPlayers: 8, hasScoreTracking: false, hasPlayMode: true },
];

export const getGame = (slug: string) => GAMES.find((g) => g.slug === slug);
