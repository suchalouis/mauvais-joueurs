import {
  pgTable,
  pgEnum,
  text,
  integer,
  boolean,
  timestamp,
  uuid,
  jsonb,
  primaryKey,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";

/**
 * Profil joueur. Trois sortes de joueurs :
 * - avec compte : `authUserId` relié à Neon Auth ;
 * - sans compte, sur son téléphone : `guestTokenHash` = empreinte du jeton du cookie invité (src/lib/guest.ts) ;
 * - ajouté à la main dans un groupe (ni l'un ni l'autre) : il n'apparaît que dans les feuilles de score.
 */
export const players = pgTable("players", {
  id: uuid("id").primaryKey().defaultRandom(),
  authUserId: text("auth_user_id").unique(),
  guestTokenHash: text("guest_token_hash").unique(),
  displayName: text("display_name").notNull(),
  avatarUrl: text("avatar_url"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Un cercle d'amis, avec ses propres classements. */
export const groups = pgTable("groups", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  inviteCode: text("invite_code").notNull().unique(),
  createdBy: uuid("created_by").references(() => players.id),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const groupRole = pgEnum("group_role", ["owner", "member"]);

export const groupMembers = pgTable(
  "group_members",
  {
    groupId: uuid("group_id").notNull().references(() => groups.id, { onDelete: "cascade" }),
    playerId: uuid("player_id").notNull().references(() => players.id, { onDelete: "cascade" }),
    role: groupRole("role").notNull().default("member"),
    joinedAt: timestamp("joined_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.groupId, t.playerId] })],
);

/**
 * Catalogue des jeux. `weight` = pondération des points gagnés (difficulté).
 * Les règles elles-mêmes vivent dans le code (src/games/<slug>).
 */
export const games = pgTable("games", {
  slug: text("slug").primaryKey(),
  name: text("name").notNull(),
  weight: integer("weight").notNull().default(1),
  minPlayers: integer("min_players").notNull(),
  maxPlayers: integer("max_players").notNull(),
  hasScoreTracking: boolean("has_score_tracking").notNull().default(false),
  hasPlayMode: boolean("has_play_mode").notNull().default(false),
});

/** Une soirée de jeu : regroupe plusieurs parties. */
export const gameNights = pgTable("game_nights", {
  id: uuid("id").primaryKey().defaultRandom(),
  groupId: uuid("group_id").notNull().references(() => groups.id, { onDelete: "cascade" }),
  title: text("title"),
  location: text("location"),
  startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
  endedAt: timestamp("ended_at", { withTimezone: true }),
});

export const matchMode = pgEnum("match_mode", ["score", "play"]);
export const matchStatus = pgEnum("match_status", ["lobby", "in_progress", "finished", "abandoned"]);

/** Une partie d'un jeu, en mode suivi des points ou en mode jeu. */
export const matches = pgTable(
  "matches",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    groupId: uuid("group_id").notNull().references(() => groups.id, { onDelete: "cascade" }),
    gameNightId: uuid("game_night_id").references(() => gameNights.id, { onDelete: "set null" }),
    gameSlug: text("game_slug").notNull().references(() => games.slug),
    mode: matchMode("mode").notNull(),
    status: matchStatus("status").notNull().default("lobby"),
    /** Règles maison / options de la partie. */
    settings: jsonb("settings").notNull().default({}),
    /** Mode jeu : état COMPLET côté serveur, secrets compris. Jamais renvoyé tel quel au client (voir viewFor). */
    publicState: jsonb("public_state"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
  },
  (t) => [index("matches_group_idx").on(t.groupId)],
);

export const matchPlayers = pgTable(
  "match_players",
  {
    matchId: uuid("match_id").notNull().references(() => matches.id, { onDelete: "cascade" }),
    playerId: uuid("player_id").notNull().references(() => players.id, { onDelete: "cascade" }),
    seat: integer("seat").notNull(),
    /** État privé (rôle secret, main de cartes) : ne jamais l'envoyer aux autres joueurs. */
    privateState: jsonb("private_state"),
    finalScore: integer("final_score"),
    rank: integer("rank"),
    /** Points de progression gagnés (pondérés par le poids du jeu). */
    progressPoints: integer("progress_points"),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }),
  },
  (t) => [primaryKey({ columns: [t.matchId, t.playerId] })],
);

/** Une manche/donne en mode suivi des points (tarot, Skull King…). */
export const rounds = pgTable(
  "rounds",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    matchId: uuid("match_id").notNull().references(() => matches.id, { onDelete: "cascade" }),
    number: integer("number").notNull(),
    /** Saisie brute propre au jeu (contrat, bouts, paris…). */
    input: jsonb("input").notNull(),
    /** Scores calculés : { [playerId]: points }. */
    scores: jsonb("scores").$type<Record<string, number>>().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  // Un numéro de donne n'existe qu'une fois par partie (protège contre les saisies simultanées).
  (t) => [uniqueIndex("rounds_match_number_idx").on(t.matchId, t.number)],
);

/** Classement ELO par joueur, par jeu, par groupe. */
export const ratings = pgTable(
  "ratings",
  {
    groupId: uuid("group_id").notNull().references(() => groups.id, { onDelete: "cascade" }),
    playerId: uuid("player_id").notNull().references(() => players.id, { onDelete: "cascade" }),
    gameSlug: text("game_slug").notNull().references(() => games.slug),
    elo: integer("elo").notNull().default(1000),
    played: integer("played").notNull().default(0),
    won: integer("won").notNull().default(0),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.groupId, t.playerId, t.gameSlug] })],
);
