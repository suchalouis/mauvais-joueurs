import { REQUIRED_POINTS, type Chelem, type Contract, type Poignee, type Side } from "./scoring";
import type { StoredTarotInput } from "./form";

export const CONTRACT_LABELS: Record<Contract, string> = {
  petite: "Petite",
  garde: "Garde",
  garde_sans: "Garde sans",
  garde_contre: "Garde contre",
};

export const POIGNEE_LABELS: Record<Poignee, string> = {
  simple: "Poignée simple",
  double: "Poignée double",
  triple: "Poignée triple",
};

export const CHELEM_LABELS: Record<Chelem, string> = {
  announced_made: "Chelem annoncé réussi",
  unannounced_made: "Chelem non annoncé réussi",
  announced_failed: "Chelem annoncé chuté",
};

export const SIDE_LABELS: Record<Side, string> = { attack: "attaque", defense: "défense" };

export const requiredPoints = (oudlers: 0 | 1 | 2 | 3) => REQUIRED_POINTS[oudlers];

/** Résumé d'une donne : « Léa · Garde · 2 bouts · 51 pts (+10) ». */
export function summarizeRound(input: StoredTarotInput, nameOf: (id: string) => string): string {
  const margin = input.points - REQUIRED_POINTS[input.oudlers];
  const parts = [
    nameOf(input.takerId),
    CONTRACT_LABELS[input.contract],
    `${input.oudlers} bout${input.oudlers > 1 ? "s" : ""}`,
    `${input.points} pts (${margin >= 0 ? "+" : ""}${margin})`,
  ];
  if (input.petitAuBout) parts.push(`petit au bout ${SIDE_LABELS[input.petitAuBout]}`);
  for (const p of input.poignees ?? []) parts.push(POIGNEE_LABELS[p].toLowerCase());
  if (input.chelem) parts.push(CHELEM_LABELS[input.chelem].toLowerCase());
  return parts.join(" · ");
}
