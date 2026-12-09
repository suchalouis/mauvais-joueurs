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
}

export const GAMES: GameMeta[] = [
  { slug: "tarot", name: "Tarot", weight: 3, minPlayers: 3, maxPlayers: 5, hasScoreTracking: true, hasPlayMode: false },
  { slug: "skull-king", name: "Skull King", weight: 2, minPlayers: 2, maxPlayers: 8, hasScoreTracking: true, hasPlayMode: false, maxRounds: 10 },
  { slug: "loup-garou", name: "Loup-garou", weight: 2, minPlayers: 6, maxPlayers: 18, hasScoreTracking: true, hasPlayMode: true },
];

export const getGame = (slug: string) => GAMES.find((g) => g.slug === slug);
