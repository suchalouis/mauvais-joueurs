/**
 * Moteur du loup-garou : machine à états pure (aucun accès base, aucun hasard caché).
 *
 * `WolfState` est l'état COMPLET de la partie, secrets compris : il ne doit jamais être envoyé
 * tel quel à un client. Chaque joueur reçoit `viewFor(state, id)`, qui ne contient que ce qu'il a
 * le droit de savoir. Toutes les fonctions qui modifient l'état renvoient un nouvel état.
 *
 * Déroulé : « reveal » (chacun découvre son rôle) → nuits (Cupidon la 1re nuit, voyante, loups,
 * sorcière) → jour (vote du village) → nuit suivante… avec le chasseur qui tire à sa mort.
 */

export type Role = "villageois" | "loup" | "voyante" | "sorciere" | "chasseur" | "cupidon";
export type SpecialRole = "voyante" | "sorciere" | "chasseur" | "cupidon";
export type Step = "cupidon" | "voyante" | "loups" | "sorciere";
export type Phase = "reveal" | "night" | "hunter" | "day" | "over";
export type Camp = "village" | "loups" | "amoureux" | "nul";
export type DeathCause = "loups" | "poison" | "vote" | "chasseur" | "chagrin";

/** Ordre de priorité quand la partie compte peu de joueurs. */
export const SPECIAL_ROLES: readonly SpecialRole[] = ["voyante", "sorciere", "chasseur", "cupidon"];
const STEP_ORDER: readonly Step[] = ["cupidon", "voyante", "loups", "sorciere"];

export const ROLE_TITLES: Record<Role, string> = {
  villageois: "Villageois",
  loup: "Loup-garou",
  voyante: "Voyante",
  sorciere: "Sorcière",
  chasseur: "Chasseur",
  cupidon: "Cupidon",
};

export const ROLE_HELP: Record<Role, string> = {
  villageois: "Tu n'as pas de pouvoir. Observe, débats et vote pour démasquer les loups.",
  loup: "Chaque nuit, les loups se mettent d'accord sur une victime. Le jour, fais-toi passer pour un villageois.",
  voyante: "Chaque nuit, tu découvres le vrai rôle d'un joueur de ton choix.",
  sorciere: "Tu as une potion de vie et une potion de mort, à usage unique. Une seule potion par nuit.",
  chasseur: "Si tu meurs, tu emportes immédiatement un joueur avec toi.",
  cupidon: "La première nuit, tu désignes deux amoureux : si l'un meurt, l'autre meurt de chagrin.",
};

const STEP_ROLE: Record<Step, Role> = { cupidon: "cupidon", voyante: "voyante", loups: "loup", sorciere: "sorciere" };

export type Rng = () => number;

/** Aléa cryptographique : les rôles ne doivent pas être prévisibles. */
export const secureRng: Rng = () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;

export interface LogEntry {
  /** Numéro de nuit en cours (0 avant la première nuit). */
  night: number;
  text: string;
}

export interface WolfState {
  /** Incrémenté à chaque transition : sert au verrou optimiste côté base et au sondage. */
  version: number;
  hostId: string;
  order: string[];
  names: Record<string, string>;
  roles: Record<string, Role>;
  dead: Record<string, { cause: DeathCause; night: number }>;
  lovers: [string, string] | null;
  phase: Phase;
  night: number;
  step: Step | null;
  ready: string[];
  wolfVotes: Record<string, string>;
  victim: string | null;
  witch: { life: boolean; death: boolean };
  witchSaved: boolean;
  poisoned: string | null;
  seen: { night: number; target: string }[];
  votes: Record<string, string>;
  hunter: { id: string; resume: "day" | "night" } | null;
  hunterQueue: string[];
  log: LogEntry[];
  /** Texte du narrateur pour la dernière transition (`id` change à chaque fois). */
  say: { id: number; lines: string[] };
  winner: Camp | null;
  winners: string[];
}

export type Action =
  | { type: "ready" }
  | { type: "cupidon"; a: string; b: string }
  | { type: "voyante"; target: string }
  | { type: "loup"; target: string }
  | { type: "sorciere"; save?: boolean; poison?: string }
  | { type: "chasseur"; target: string }
  | { type: "vote"; target: string };

export type EngineResult = { ok: true; state: WolfState } | { ok: false; error: string };

class WolfError extends Error {}
const err = (message: string) => new WolfError(message);

// ───────────────────────── Composition ─────────────────────────

export const wolfCount = (n: number) => Math.max(1, Math.round(n / 4));

/** Rôles d'une partie à `n` joueurs : ~1 loup sur 4, les rôles spéciaux choisis, le reste villageois. */
export function composeRoles(n: number, enabled: readonly SpecialRole[]): Role[] {
  const wolves = wolfCount(n);
  // On garde toujours au moins un simple villageois.
  const room = Math.max(0, n - wolves - 1);
  const specials = SPECIAL_ROLES.filter((r) => enabled.includes(r)).slice(0, room);
  const villagers = n - wolves - specials.length;
  return [
    ...Array<Role>(wolves).fill("loup"),
    ...specials,
    ...Array<Role>(villagers).fill("villageois"),
  ];
}

function shuffle<T>(items: T[], rng: Rng): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function createGame(opts: {
  playerIds: string[];
  names: Record<string, string>;
  hostId: string;
  enabled: readonly SpecialRole[];
  rng?: Rng;
}): WolfState {
  const { playerIds, names, hostId, enabled, rng = secureRng } = opts;
  if (new Set(playerIds).size !== playerIds.length) throw new Error("Joueurs en double.");
  if (playerIds.length < 3) throw new Error("Il faut au moins 3 joueurs.");
  const roles = shuffle(composeRoles(playerIds.length, enabled), rng);
  return {
    version: 1,
    hostId,
    order: [...playerIds],
    names: { ...names },
    roles: Object.fromEntries(playerIds.map((id, i) => [id, roles[i]])),
    dead: {},
    lovers: null,
    phase: "reveal",
    night: 0,
    step: null,
    ready: [],
    wolfVotes: {},
    victim: null,
    witch: { life: true, death: true },
    witchSaved: false,
    poisoned: null,
    seen: [],
    votes: {},
    hunter: null,
    hunterQueue: [],
    log: [],
    say: { id: 1, lines: ["La partie commence. Chacun regarde discrètement son rôle sur son téléphone, sans le montrer."] },
    winner: null,
    winners: [],
  };
}

// ───────────────────────── Helpers ─────────────────────────

const name = (s: WolfState, id: string) => s.names[id] ?? "?";
const alive = (s: WolfState) => s.order.filter((id) => !s.dead[id]);
const aliveWith = (s: WolfState, role: Role) => alive(s).filter((id) => s.roles[id] === role);
const isAlive = (s: WolfState, id: string) => s.order.includes(id) && !s.dead[id];
const roleName = (r: Role) => ROLE_TITLES[r].toLowerCase();

/** Joueurs qui doivent agir à une étape de nuit (vide = l'étape est sautée). */
function stepActors(s: WolfState, step: Step): string[] {
  if (step === "cupidon" && s.night !== 1) return [];
  return aliveWith(s, STEP_ROLE[step]);
}

const STEP_INTRO: Record<Step, string> = {
  cupidon: "Cupidon se réveille. Il désigne les deux joueurs qui tomberont amoureux.",
  voyante: "La voyante se réveille. Elle désigne un joueur dont elle veut connaître le rôle.",
  loups: "Les loups-garous se réveillent. Ils se mettent d'accord, en silence, sur leur victime.",
  sorciere: "La sorcière se réveille. Elle découvre la victime des loups et décide d'utiliser, ou non, ses potions.",
};

const STEP_OUTRO: Record<Step, string> = {
  cupidon: "Cupidon se rendort. Les amoureux se réveillent, se reconnaissent, puis se rendorment.",
  voyante: "La voyante se rendort.",
  loups: "Les loups-garous se rendorment.",
  sorciere: "La sorcière se rendort.",
};

function log(s: WolfState, text: string) {
  s.log.push({ night: s.night, text });
}

// ───────────────────────── Transitions ─────────────────────────

function startNight(s: WolfState, lines: string[]) {
  s.phase = "night";
  s.night += 1;
  s.wolfVotes = {};
  s.victim = null;
  s.witchSaved = false;
  s.poisoned = null;
  s.votes = {};
  lines.push("La nuit tombe sur le village. Tout le monde ferme les yeux.");
  advanceFrom(s, null, lines);
}

/** Passe à l'étape de nuit suivante qui a quelqu'un à faire jouer ; sinon, c'est l'aube. */
function advanceFrom(s: WolfState, current: Step | null, lines: string[]) {
  for (let i = current ? STEP_ORDER.indexOf(current) + 1 : 0; i < STEP_ORDER.length; i++) {
    if (stepActors(s, STEP_ORDER[i]).length > 0) {
      s.step = STEP_ORDER[i];
      lines.push(STEP_INTRO[STEP_ORDER[i]]);
      return;
    }
  }
  resolveNight(s, lines);
}

function completeStep(s: WolfState, step: Step, lines: string[]) {
  lines.push(STEP_OUTRO[step]);
  advanceFrom(s, step, lines);
}

function resolveNight(s: WolfState, lines: string[]) {
  s.step = null;
  const kills: { id: string; cause: DeathCause }[] = [];
  if (s.victim && !s.witchSaved) kills.push({ id: s.victim, cause: "loups" });
  if (s.poisoned) kills.push({ id: s.poisoned, cause: "poison" });
  lines.push("Le jour se lève. Tout le village se réveille.");
  const died = applyDeaths(s, kills, lines);
  if (died === 0) {
    lines.push("Cette nuit, personne n'est mort.");
    log(s, "Nuit calme : personne n'est mort.");
  }
  afterDeaths(s, "day", lines);
}

const DEATH_TEXT: Record<DeathCause, string> = {
  loups: "a été dévoré par les loups",
  poison: "a été empoisonné",
  vote: "a été éliminé par le village",
  chasseur: "a été abattu par le chasseur",
  chagrin: "meurt de chagrin, par amour",
};

/** Tue les joueurs (et leur amoureux), révèle leur rôle, file les chasseurs en attente. */
function applyDeaths(s: WolfState, kills: { id: string; cause: DeathCause }[], lines: string[]): number {
  const queue = [...kills];
  let count = 0;
  while (queue.length) {
    const { id, cause } = queue.shift()!;
    if (!isAlive(s, id)) continue;
    s.dead[id] = { cause, night: s.night };
    count++;
    const text = `${name(s, id)} ${DEATH_TEXT[cause]}. Son rôle : ${roleName(s.roles[id])}.`;
    lines.push(text);
    log(s, text);
    if (s.roles[id] === "chasseur") s.hunterQueue.push(id);
    if (s.lovers?.includes(id)) {
      const other = s.lovers[0] === id ? s.lovers[1] : s.lovers[0];
      queue.push({ id: other, cause: "chagrin" });
    }
  }
  return count;
}

/** Après des morts : chasseur à faire tirer, sinon victoire éventuelle, sinon suite de la partie. */
function afterDeaths(s: WolfState, resume: "day" | "night", lines: string[]) {
  const hunterId = s.hunterQueue.shift();
  if (hunterId) {
    s.phase = "hunter";
    s.hunter = { id: hunterId, resume };
    lines.push(`${name(s, hunterId)} était le chasseur : il tire une dernière fois.`);
    return;
  }
  s.hunter = null;
  const winner = checkWin(s);
  if (winner) return endGame(s, winner, lines);
  if (resume === "day") {
    s.phase = "day";
    s.votes = {};
    lines.push("Le village débat, puis vote pour éliminer un suspect.");
  } else {
    startNight(s, lines);
  }
}

export function checkWin(s: WolfState): Camp | null {
  const living = alive(s);
  const wolves = living.filter((id) => s.roles[id] === "loup").length;
  const others = living.length - wolves;
  if (living.length === 0) return "nul";
  if (s.lovers && living.length === 2 && living.every((id) => s.lovers!.includes(id)) && wolves === 1) {
    return "amoureux";
  }
  if (wolves === 0) return "village";
  if (wolves >= others) return "loups";
  return null;
}

const CAMP_TEXT: Record<Camp, string> = {
  village: "Victoire des villageois !",
  loups: "Victoire des loups-garous !",
  amoureux: "Victoire des amoureux !",
  nul: "Personne n'a survécu : match nul.",
};

function endGame(s: WolfState, winner: Camp, lines: string[]) {
  s.phase = "over";
  s.step = null;
  s.hunter = null;
  s.winner = winner;
  s.winners =
    winner === "village" ? s.order.filter((id) => s.roles[id] !== "loup")
    : winner === "loups" ? s.order.filter((id) => s.roles[id] === "loup")
    : winner === "amoureux" ? [...(s.lovers ?? [])]
    : [];
  lines.push(`La partie est terminée. ${CAMP_TEXT[winner]}`);
  log(s, CAMP_TEXT[winner]);
}

function resolveVote(s: WolfState, lines: string[]) {
  const tally = new Map<string, number>();
  for (const target of Object.values(s.votes)) tally.set(target, (tally.get(target) ?? 0) + 1);
  const sorted = [...tally.entries()].sort((a, b) => b[1] - a[1]);
  const summary = sorted.map(([id, n]) => `${name(s, id)} (${n})`).join(", ");
  const tie = sorted.length === 0 || (sorted.length > 1 && sorted[0][1] === sorted[1][1]);

  if (summary) {
    lines.push(`Le village a voté : ${summary}.`);
    log(s, `Votes : ${summary}.`);
  }
  if (tie) {
    lines.push("Égalité : personne n'est éliminé.");
    log(s, "Égalité : personne n'est éliminé.");
    s.votes = {};
    return startNight(s, lines);
  }
  applyDeaths(s, [{ id: sorted[0][0], cause: "vote" }], lines);
  afterDeaths(s, "night", lines);
}

// ───────────────────────── Actions ─────────────────────────

function commit(s: WolfState, lines: string[]): EngineResult {
  s.version += 1;
  s.say = { id: s.say.id + 1, lines };
  return { ok: true, state: s };
}

function guard(fn: () => EngineResult): EngineResult {
  try {
    return fn();
  } catch (e) {
    if (e instanceof WolfError) return { ok: false, error: e.message };
    throw e;
  }
}

function requireTarget(s: WolfState, id: string | undefined): string {
  if (!id || !isAlive(s, id)) throw err("Choisis un joueur encore en vie.");
  return id;
}

function requireStep(s: WolfState, actorId: string, step: Step) {
  if (s.phase !== "night" || s.step !== step || !stepActors(s, step).includes(actorId)) {
    throw err("Ce n'est pas ton tour.");
  }
}

/** Applique l'action d'un joueur. Ne modifie pas `state`. */
export function act(state: WolfState, actorId: string, action: Action): EngineResult {
  return guard(() => {
    const s = structuredClone(state);
    const lines: string[] = [];
    if (!s.order.includes(actorId)) throw err("Tu ne joues pas cette partie.");
    if (s.phase === "over") throw err("La partie est terminée.");

    switch (action.type) {
      case "ready": {
        if (s.phase !== "reveal") throw err("La partie a déjà commencé.");
        if (!s.ready.includes(actorId)) s.ready.push(actorId);
        if (s.ready.length === s.order.length) startNight(s, lines);
        break;
      }
      case "cupidon": {
        requireStep(s, actorId, "cupidon");
        const a = requireTarget(s, action.a);
        const b = requireTarget(s, action.b);
        if (a === b) throw err("Choisis deux joueurs différents.");
        s.lovers = [a, b];
        completeStep(s, "cupidon", lines);
        break;
      }
      case "voyante": {
        requireStep(s, actorId, "voyante");
        const target = requireTarget(s, action.target);
        if (target === actorId) throw err("Tu ne peux pas t'espionner toi-même.");
        s.seen.push({ night: s.night, target });
        completeStep(s, "voyante", lines);
        break;
      }
      case "loup": {
        requireStep(s, actorId, "loups");
        const target = requireTarget(s, action.target);
        if (s.roles[target] === "loup") throw err("Les loups ne se dévorent pas entre eux.");
        s.wolfVotes[actorId] = target;
        const wolves = aliveWith(s, "loup");
        const votes = wolves.map((w) => s.wolfVotes[w]);
        // Les loups doivent être unanimes ; tant qu'ils ne le sont pas, ils peuvent changer d'avis.
        if (votes.every((v) => v === votes[0] && v !== undefined)) {
          s.victim = votes[0];
          completeStep(s, "loups", lines);
        }
        break;
      }
      case "sorciere": {
        requireStep(s, actorId, "sorciere");
        if (action.save && action.poison) throw err("Une seule potion par nuit.");
        if (action.save) {
          if (!s.witch.life) throw err("Tu as déjà utilisé ta potion de vie.");
          if (!s.victim) throw err("Personne n'est à sauver cette nuit.");
          s.witch.life = false;
          s.witchSaved = true;
        } else if (action.poison) {
          if (!s.witch.death) throw err("Tu as déjà utilisé ta potion de mort.");
          const target = requireTarget(s, action.poison);
          if (target === actorId) throw err("Tu ne peux pas t'empoisonner toi-même.");
          s.witch.death = false;
          s.poisoned = target;
        }
        completeStep(s, "sorciere", lines);
        break;
      }
      case "chasseur": {
        if (s.phase !== "hunter" || s.hunter?.id !== actorId) throw err("Ce n'est pas ton tour.");
        const target = requireTarget(s, action.target);
        const resume = s.hunter.resume;
        s.hunter = null;
        applyDeaths(s, [{ id: target, cause: "chasseur" }], lines);
        afterDeaths(s, resume, lines);
        break;
      }
      case "vote": {
        if (s.phase !== "day") throw err("Ce n'est pas le moment de voter.");
        if (!isAlive(s, actorId)) throw err("Les morts ne votent pas.");
        const target = requireTarget(s, action.target);
        if (target === actorId) throw err("Tu ne peux pas voter contre toi-même.");
        s.votes[actorId] = target;
        if (alive(s).every((id) => s.votes[id])) resolveVote(s, lines);
        break;
      }
    }
    return commit(s, lines);
  });
}

/**
 * Le meneur débloque la partie quand un joueur ne répond plus : valide l'étape en cours avec
 * ce qui a déjà été saisi (loups : cible la plus votée, sinon aléatoire ; autres rôles : pas d'action).
 */
export function force(state: WolfState, actorId: string, rng: Rng = secureRng): EngineResult {
  return guard(() => {
    if (actorId !== state.hostId) throw err("Seul le meneur peut débloquer la partie.");
    const s = structuredClone(state);
    const lines: string[] = [];
    switch (s.phase) {
      case "over":
        throw err("La partie est terminée.");
      case "reveal":
        startNight(s, lines);
        break;
      case "night": {
        const step = s.step!;
        if (step === "loups") {
          const tally = new Map<string, number>();
          for (const t of Object.values(s.wolfVotes)) tally.set(t, (tally.get(t) ?? 0) + 1);
          const best = Math.max(0, ...tally.values());
          const top = [...tally.entries()].filter(([, n]) => n === best).map(([id]) => id);
          const pool = top.length ? top : alive(s).filter((id) => s.roles[id] !== "loup");
          s.victim = pool[Math.floor(rng() * pool.length)] ?? null;
        }
        completeStep(s, step, lines);
        break;
      }
      case "hunter": {
        // Le chasseur ne tire pas.
        const resume = s.hunter!.resume;
        s.hunter = null;
        afterDeaths(s, resume, lines);
        break;
      }
      case "day":
        resolveVote(s, lines);
        break;
    }
    return commit(s, lines);
  });
}

// ───────────────────────── Vues filtrées ─────────────────────────

export type Prompt =
  | { kind: "ready" }
  | { kind: "cupidon"; targets: string[] }
  | { kind: "voyante"; targets: string[] }
  | { kind: "loup"; targets: string[]; votes: Record<string, string>; mine: string | null }
  | { kind: "sorciere"; victim: string | null; canSave: boolean; canPoison: boolean; targets: string[] }
  | { kind: "chasseur"; targets: string[] }
  | { kind: "vote"; targets: string[]; mine: string | null; cast: number; total: number };

export interface WolfView {
  version: number;
  say: { id: number; lines: string[] };
  phase: Phase;
  night: number;
  viewer: {
    id: string;
    isHost: boolean;
    isPlayer: boolean;
    role: Role | null;
    alive: boolean;
    /** L'amoureux du joueur, s'il en a un. */
    loverId: string | null;
  };
  players: {
    id: string;
    name: string;
    alive: boolean;
    /** Rôle connu du spectateur : le sien, ceux des morts, de ses complices loups, ou tous en fin de partie. */
    role: Role | null;
    cause: DeathCause | null;
  }[];
  log: LogEntry[];
  /** Ce que le spectateur peut/doit faire maintenant (null = attendre). */
  prompt: Prompt | null;
  /** Découvertes de la voyante. */
  seen: { night: number; target: string; role: Role }[];
  /** Réservé au meneur : qui/quoi la partie attend. */
  waiting: { label: string; ids: string[] } | null;
  /** Paire d'amoureux, visible du meneur extérieur ou en fin de partie. */
  lovers: [string, string] | null;
  winner: Camp | null;
  winners: string[];
}

const STEP_LABEL: Record<Step, string> = {
  cupidon: "Cupidon",
  voyante: "La voyante",
  loups: "Les loups-garous",
  sorciere: "La sorcière",
};

export function viewFor(s: WolfState, viewerId: string): WolfView {
  const isHost = viewerId === s.hostId;
  const isPlayer = s.order.includes(viewerId);
  const myRole = isPlayer ? s.roles[viewerId] : null;
  /** Meneur qui ne joue pas : il voit tout. */
  const god = isHost && !isPlayer;
  const over = s.phase === "over";
  const living = alive(s);
  const meAlive = isAlive(s, viewerId);

  const knows = (id: string) =>
    over || god || !!s.dead[id] || id === viewerId || (myRole === "loup" && s.roles[id] === "loup");

  const loverId =
    isPlayer && s.lovers?.includes(viewerId) ? (s.lovers[0] === viewerId ? s.lovers[1] : s.lovers[0]) : null;

  const others = living.filter((id) => id !== viewerId);

  let prompt: Prompt | null = null;
  if (isPlayer) {
    if (s.phase === "reveal" && !s.ready.includes(viewerId)) prompt = { kind: "ready" };
    else if (s.phase === "night" && s.step && stepActors(s, s.step).includes(viewerId)) {
      switch (s.step) {
        case "cupidon":
          prompt = { kind: "cupidon", targets: living };
          break;
        case "voyante":
          prompt = { kind: "voyante", targets: others };
          break;
        case "loups":
          prompt = {
            kind: "loup",
            targets: living.filter((id) => s.roles[id] !== "loup"),
            votes: s.wolfVotes,
            mine: s.wolfVotes[viewerId] ?? null,
          };
          break;
        case "sorciere":
          prompt = {
            kind: "sorciere",
            victim: s.victim,
            canSave: s.witch.life && !!s.victim,
            canPoison: s.witch.death,
            targets: others,
          };
          break;
      }
    } else if (s.phase === "hunter" && s.hunter?.id === viewerId) {
      prompt = { kind: "chasseur", targets: living };
    } else if (s.phase === "day" && meAlive) {
      prompt = {
        kind: "vote",
        targets: others,
        mine: s.votes[viewerId] ?? null,
        cast: Object.keys(s.votes).length,
        total: living.length,
      };
    }
  }

  let waiting: WolfView["waiting"] = null;
  if (isHost && s.phase !== "over") {
    if (s.phase === "reveal") waiting = { label: "Joueurs qui n'ont pas validé leur rôle", ids: s.order.filter((id) => !s.ready.includes(id)) };
    else if (s.phase === "night" && s.step) waiting = { label: STEP_LABEL[s.step], ids: god ? stepActors(s, s.step) : [] };
    else if (s.phase === "hunter" && s.hunter) waiting = { label: "Le chasseur", ids: [s.hunter.id] };
    else if (s.phase === "day") waiting = { label: "Joueurs qui n'ont pas voté", ids: living.filter((id) => !s.votes[id]) };
  }

  return {
    version: s.version,
    say: s.say,
    phase: s.phase,
    night: s.night,
    viewer: { id: viewerId, isHost, isPlayer, role: myRole, alive: meAlive, loverId },
    players: s.order.map((id) => ({
      id,
      name: name(s, id),
      alive: !s.dead[id],
      role: knows(id) ? s.roles[id] : null,
      cause: s.dead[id]?.cause ?? null,
    })),
    log: s.log,
    prompt,
    seen: myRole === "voyante" ? s.seen.map((x) => ({ ...x, role: s.roles[x.target] })) : [],
    waiting,
    lovers: god || over ? s.lovers : null,
    winner: s.winner,
    winners: s.winners,
  };
}

/** Classement final : vainqueurs rang 1, les autres derniers (null tant que la partie court). */
export function finalRanking(s: WolfState): { playerId: string; won: boolean }[] | null {
  if (s.phase !== "over") return null;
  return s.order.map((playerId) => ({ playerId, won: s.winners.includes(playerId) }));
}
