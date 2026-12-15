/**
 * Dés menteurs (jeu du Perudo / Liar's dice) : moteur pur, sans base de données ni réseau.
 *
 * Règles retenues (simples et sans ambiguïté) :
 *  - 2 à 8 joueurs, 5 dés chacun, lancés en secret au début de chaque manche.
 *  - À son tour, on annonce un nombre de dés montrant une face (2 à 6) parmi TOUS les dés de la table,
 *    en surenchérissant : plus de dés, ou autant de dés mais une face plus haute. Les 1 sont des jokers :
 *    ils comptent pour n'importe quelle face, et on ne peut pas les annoncer.
 *  - Ou bien on crie « Menteur ! » : tous les dés sont dévoilés. Si l'annonce est juste (au moins autant de
 *    dés que prévu, jokers compris), celui qui a crié perd un dé ; sinon c'est l'annonceur.
 *  - Celui qui perd un dé commence la manche suivante (ou son voisin s'il est éliminé). Sans dé, on est éliminé.
 *  - Le dernier joueur en lice gagne. Les autres sont classés dans l'ordre inverse de leur élimination.
 */

export const DICE_PER_PLAYER = 5;
export const FACES = [2, 3, 4, 5, 6] as const;
export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 8;

export type Rng = () => number;

/** Aléa non prévisible pour les lancers (les dés des autres sont secrets). */
export const secureRng: Rng = () => {
  const a = new Uint32Array(1);
  crypto.getRandomValues(a);
  return a[0] / 2 ** 32;
};

export interface Bid {
  by: string;
  qty: number;
  face: number;
}

export interface Reveal {
  challenger: string;
  bidder: string;
  bid: Bid;
  /** Dés montrant la face annoncée, jokers compris. */
  count: number;
  loser: string;
  hands: Record<string, number[]>;
}

export interface LogEntry {
  id: number;
  text: string;
}

export type Phase = "bidding" | "reveal" | "over";

/** État COMPLET (contient les dés de tout le monde) : ne jamais l'envoyer tel quel aux joueurs. */
export interface DiceState {
  version: number;
  hostId: string;
  order: string[];
  names: Record<string, string>;
  dice: Record<string, number>;
  hands: Record<string, number[]>;
  phase: Phase;
  round: number;
  turn: string | null;
  bid: Bid | null;
  reveal: Reveal | null;
  /** Dans l'ordre des éliminations. */
  eliminated: string[];
  winners: string[];
  log: LogEntry[];
  logSeq: number;
}

export type Action = { type: "bid"; qty: number; face: number } | { type: "challenge" } | { type: "next" };

export type EngineResult = { ok: true; state: DiceState } | { ok: false; error: string };

const LOG_KEEP = 40;
const err = (error: string): EngineResult => ({ ok: false, error });

const rollDie = (rng: Rng) => 1 + Math.floor(rng() * 6);
const roll = (n: number, rng: Rng) => Array.from({ length: n }, () => rollDie(rng));

export const alive = (s: DiceState) => s.order.filter((id) => s.dice[id] > 0);
export const totalDice = (s: Pick<DiceState, "dice">) => Object.values(s.dice).reduce((a, b) => a + b, 0);

function say(s: DiceState, text: string) {
  s.logSeq += 1;
  s.log.push({ id: s.logSeq, text });
  if (s.log.length > LOG_KEEP) s.log.splice(0, s.log.length - LOG_KEEP);
}

/** Prochain joueur en lice après `from` (dans l'ordre de la table). */
function nextAlive(s: DiceState, from: string): string {
  const start = s.order.indexOf(from);
  for (let i = 1; i <= s.order.length; i++) {
    const id = s.order[(start + i) % s.order.length];
    if (s.dice[id] > 0) return id;
  }
  return from;
}

export function createGame(opts: {
  playerIds: string[];
  names: Record<string, string>;
  hostId: string;
  rng?: Rng;
}): DiceState {
  const { playerIds, names, hostId, rng = secureRng } = opts;
  if (new Set(playerIds).size !== playerIds.length) throw new Error("Joueurs en double.");
  if (playerIds.length < MIN_PLAYERS || playerIds.length > MAX_PLAYERS) {
    throw new Error(`Les dés menteurs se jouent de ${MIN_PLAYERS} à ${MAX_PLAYERS} joueurs.`);
  }
  const s: DiceState = {
    version: 0,
    hostId,
    order: [...playerIds],
    names: { ...names },
    dice: Object.fromEntries(playerIds.map((id) => [id, DICE_PER_PLAYER])),
    hands: {},
    phase: "bidding",
    round: 0,
    turn: null,
    bid: null,
    reveal: null,
    eliminated: [],
    winners: [],
    log: [],
    logSeq: 0,
  };
  startRound(s, playerIds[0], rng);
  return s;
}

function startRound(s: DiceState, starter: string, rng: Rng) {
  s.round += 1;
  s.phase = "bidding";
  s.bid = null;
  s.reveal = null;
  s.turn = starter;
  s.hands = Object.fromEntries(alive(s).map((id) => [id, roll(s.dice[id], rng)]));
  say(s, `Manche ${s.round} : ${s.names[starter]} commence (${totalDice(s)} dés en jeu).`);
}

/** Une annonce est valable si elle surenchérit sur la précédente et reste possible avec les dés en jeu. */
export function isValidBid(current: Pick<Bid, "qty" | "face"> | null, qty: number, face: number, total: number): boolean {
  if (!Number.isInteger(qty) || !Number.isInteger(face)) return false;
  if (!(FACES as readonly number[]).includes(face) || qty < 1 || qty > total) return false;
  if (!current) return true;
  return qty > current.qty || (qty === current.qty && face > current.face);
}

/** La plus petite surenchère possible, ou null s'il n'y en a plus (il ne reste qu'à crier « Menteur ! »). */
export function minimalRaise(current: Pick<Bid, "qty" | "face"> | null, total: number): { qty: number; face: number } | null {
  const candidate = !current ? { qty: 1, face: 2 } : current.face < 6 ? { qty: current.qty, face: current.face + 1 } : { qty: current.qty + 1, face: 2 };
  return isValidBid(current, candidate.qty, candidate.face, total) ? candidate : null;
}

export const countFace = (hands: Record<string, number[]>, face: number) =>
  Object.values(hands).reduce((n, h) => n + h.filter((d) => d === face || d === 1).length, 0);

function eliminate(s: DiceState, id: string) {
  s.dice[id] = 0;
  delete s.hands[id];
  s.eliminated.push(id);
}

/** Termine la partie s'il ne reste qu'un joueur. */
function checkOver(s: DiceState): boolean {
  const left = alive(s);
  if (left.length > 1) return false;
  s.phase = "over";
  s.turn = null;
  s.winners = left;
  say(s, `${s.names[left[0]]} remporte la partie !`);
  return true;
}

export function act(state: DiceState, actorId: string, action: Action, rng: Rng = secureRng): EngineResult {
  if (state.phase === "over") return err("La partie est terminée.");
  if (!state.order.includes(actorId)) return err("Tu ne joues pas dans cette partie.");
  const s = structuredClone(state);
  s.version += 1;

  switch (action.type) {
    case "bid": {
      if (s.phase !== "bidding") return err("La manche est terminée : lancez la suivante.");
      if (s.turn !== actorId) return err("Ce n'est pas ton tour.");
      if (!isValidBid(s.bid, action.qty, action.face, totalDice(s))) {
        return err(s.bid ? "Il faut surenchérir : plus de dés, ou autant avec une face plus haute." : "Annonce impossible.");
      }
      s.bid = { by: actorId, qty: action.qty, face: action.face };
      say(s, `${s.names[actorId]} annonce ${action.qty} × ${action.face}.`);
      s.turn = nextAlive(s, actorId);
      return { ok: true, state: s };
    }

    case "challenge": {
      if (s.phase !== "bidding") return err("La manche est terminée : lancez la suivante.");
      if (s.turn !== actorId) return err("Ce n'est pas ton tour.");
      if (!s.bid) return err("Il n'y a encore rien à contester.");
      const bid = s.bid;
      const count = countFace(s.hands, bid.face);
      const loser = count >= bid.qty ? actorId : bid.by;
      s.reveal = { challenger: actorId, bidder: bid.by, bid, count, loser, hands: structuredClone(s.hands) };
      say(
        s,
        `${s.names[actorId]} crie « Menteur ! » sur ${bid.qty} × ${bid.face} : il y en avait ${count}. ${s.names[loser]} perd un dé.`,
      );
      s.dice[loser] -= 1;
      if (s.dice[loser] === 0) {
        eliminate(s, loser);
        say(s, `${s.names[loser]} est éliminé.`);
      }
      s.phase = "reveal";
      s.turn = null;
      checkOver(s);
      return { ok: true, state: s };
    }

    case "next": {
      if (s.phase !== "reveal") return err("Rien à lancer pour l'instant.");
      if (s.dice[actorId] === 0 && actorId !== s.hostId) return err("Tu es éliminé : un joueur encore en lice lance la manche.");
      const loser = s.reveal!.loser;
      startRound(s, s.dice[loser] > 0 ? loser : nextAlive(s, loser), rng);
      return { ok: true, state: s };
    }
  }
}

/** Le meneur retire un joueur qui ne répond plus (c'est son tour) : il est éliminé et la manche est relancée. */
export function kick(state: DiceState, hostId: string, rng: Rng = secureRng): EngineResult {
  if (state.phase !== "bidding" || !state.turn) return err("Personne à retirer pour l'instant.");
  if (hostId !== state.hostId) return err("Seul le meneur peut retirer un joueur.");
  const s = structuredClone(state);
  s.version += 1;
  const target = s.turn!;
  say(s, `${s.names[target]} est retiré de la partie par le meneur.`);
  eliminate(s, target);
  if (checkOver(s)) return { ok: true, state: s };
  startRound(s, nextAlive(s, target), rng);
  return { ok: true, state: s };
}

/** Rang final de chacun : le vainqueur est 1er, puis dans l'ordre inverse des éliminations. */
export function finalRanking(state: DiceState): Record<string, number> {
  const n = state.order.length;
  const ranks: Record<string, number> = {};
  for (const id of state.winners) ranks[id] = 1;
  state.eliminated.forEach((id, i) => (ranks[id] = n - i));
  return ranks;
}

export interface DiceView {
  version: number;
  phase: Phase;
  round: number;
  meId: string;
  hostId: string;
  isPlayer: boolean;
  players: { id: string; name: string; dice: number; alive: boolean; isTurn: boolean }[];
  /** Mes dés (vide si je suis éliminé ou spectateur). */
  myHand: number[];
  turnId: string | null;
  bid: Bid | null;
  totalDice: number;
  /** Dévoilement de la dernière manche, avec les dés de tout le monde (jamais avant la fin d'un défi). */
  reveal: Reveal | null;
  log: LogEntry[];
  ranking: { id: string; name: string; rank: number }[] | null;
  canKick: boolean;
}

export function viewFor(s: DiceState, viewerId: string): DiceView {
  const over = s.phase === "over";
  const ranks = over ? finalRanking(s) : null;
  return {
    version: s.version,
    phase: s.phase,
    round: s.round,
    meId: viewerId,
    hostId: s.hostId,
    isPlayer: s.order.includes(viewerId),
    players: s.order.map((id) => ({ id, name: s.names[id], dice: s.dice[id], alive: s.dice[id] > 0, isTurn: s.turn === id })),
    myHand: [...(s.hands[viewerId] ?? [])],
    turnId: s.turn,
    bid: s.bid,
    totalDice: totalDice(s),
    reveal: s.reveal,
    log: s.log.slice(-12),
    ranking: ranks
      ? s.order.map((id) => ({ id, name: s.names[id], rank: ranks[id] })).sort((a, b) => a.rank - b.rank)
      : null,
    canKick: viewerId === s.hostId && s.phase === "bidding",
  };
}
