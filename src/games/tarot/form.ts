/**
 * Passage entre les valeurs du formulaire (chaînes) et une saisie de donne validée.
 * Utilisé à la fois par l'aperçu côté navigateur et par le serveur : mêmes règles partout.
 */
import {
  CONTRACT_MULTIPLIER,
  scoreTarotRound,
  TarotInputError,
  type Chelem,
  type Contract,
  type Poignee,
  type Side,
  type TarotRoundInput,
  type TarotRoundResult,
} from "./scoring";

/** Ce qu'on stocke en base : la saisie sans la liste des joueurs (fixée par la partie). */
export type StoredTarotInput = Omit<TarotRoundInput, "playerIds">;

// `type` (et non `interface`) pour rester assignable à Record<string, string>.
export type TarotFormValues = {
  takerId: string;
  /** À 5 joueurs uniquement ; l'identifiant du preneur = il s'est appelé lui-même. */
  partnerId: string;
  contract: string;
  oudlers: string;
  points: string;
  /** "" | "attack" | "defense" */
  petitAuBout: string;
  /** "" | "simple" | "double" | "triple" */
  poignee: string;
  /** "" | "announced_made" | "unannounced_made" | "announced_failed" */
  chelem: string;
};

export const DEFAULT_VALUES: TarotFormValues = {
  takerId: "",
  partnerId: "",
  contract: "garde",
  oudlers: "1",
  points: "",
  petitAuBout: "",
  poignee: "",
  chelem: "",
};

export type BuildResult =
  | { ok: true; input: StoredTarotInput; result: TarotRoundResult }
  | { ok: false; error: string };

const isContract = (v: string): v is Contract => v in CONTRACT_MULTIPLIER;
const isSide = (v: string): v is Side => v === "attack" || v === "defense";
const isPoignee = (v: string): v is Poignee => v === "simple" || v === "double" || v === "triple";
const isChelem = (v: string): v is Chelem =>
  v === "announced_made" || v === "unannounced_made" || v === "announced_failed";

export function buildTarotInput(values: TarotFormValues, playerIds: string[]): BuildResult {
  if (!values.takerId) return { ok: false, error: "Choisis le preneur." };
  if (!isContract(values.contract)) return { ok: false, error: "Choisis un contrat." };

  const oudlers = Number(values.oudlers);
  if (![0, 1, 2, 3].includes(oudlers)) return { ok: false, error: "Indique le nombre de bouts." };

  if (values.points.trim() === "") return { ok: false, error: "Indique les points de l'attaque." };
  const points = Number(values.points);
  if (!Number.isInteger(points) || points < 0 || points > 91) {
    return { ok: false, error: "Les points de l'attaque doivent être un entier entre 0 et 91." };
  }

  const needsPartner = playerIds.length === 5;
  if (needsPartner && !values.partnerId) return { ok: false, error: "Choisis le joueur appelé." };

  const input: StoredTarotInput = {
    takerId: values.takerId,
    contract: values.contract,
    oudlers: oudlers as 0 | 1 | 2 | 3,
    points,
    ...(needsPartner ? { partnerId: values.partnerId } : {}),
    petitAuBout: isSide(values.petitAuBout) ? values.petitAuBout : null,
    poignees: isPoignee(values.poignee) ? [values.poignee] : [],
    chelem: isChelem(values.chelem) ? values.chelem : null,
  };

  try {
    return { ok: true, input, result: scoreTarotRound({ ...input, playerIds }) };
  } catch (err) {
    if (err instanceof TarotInputError) return { ok: false, error: err.message };
    throw err;
  }
}

/** Remplit le formulaire à partir d'une donne enregistrée (modification). */
export function inputToValues(input: StoredTarotInput): TarotFormValues {
  return {
    takerId: input.takerId,
    partnerId: input.partnerId ?? "",
    contract: input.contract,
    oudlers: String(input.oudlers),
    points: String(input.points),
    petitAuBout: input.petitAuBout ?? "",
    poignee: input.poignees?.[0] ?? "",
    chelem: input.chelem ?? "",
  };
}

/** Lit les valeurs depuis un enregistrement de chaînes (champs d'un formulaire). */
export function tarotValuesFromRecord(rec: Record<string, string>): TarotFormValues {
  const get = (key: keyof TarotFormValues) => rec[key] ?? "";
  return {
    takerId: get("takerId"),
    partnerId: get("partnerId"),
    contract: get("contract"),
    oudlers: get("oudlers"),
    points: get("points"),
    petitAuBout: get("petitAuBout"),
    poignee: get("poignee"),
    chelem: get("chelem"),
  };
}
