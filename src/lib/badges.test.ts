import { GAMES } from "../games/catalog";
import { describe, expect, it } from "vitest";
import { computeBadges, type PlayedMatch } from "./badges";

const day = (n: number) => new Date(Date.UTC(2026, 9, n, 12));
const m = (n: number, gameSlug: string, won: boolean, role?: string): PlayedMatch => ({ gameSlug, finishedAt: day(n), won, role });
const badge = (history: PlayedMatch[], id: string, titles: string[] = []) => computeBadges(history, titles).find((b) => b.id === id)!;

describe("computeBadges", () => {
  it("aucun badge sans partie, avec un avancement à zéro", () => {
    const all = computeBadges([]);
    expect(all.every((b) => !b.earned && b.progress.current === 0 && b.earnedAt === null)).toBe(true);
  });

  it("donne les mêmes identifiants uniques, dans un ordre stable", () => {
    const ids = computeBadges([]).map((b) => b.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(computeBadges([m(1, "tarot", true)]).map((b) => b.id)).toEqual(ids);
  });

  it("première partie et première victoire", () => {
    const h = [m(1, "tarot", false), m(2, "tarot", true)];
    expect(badge(h, "first-game")).toMatchObject({ earned: true, earnedAt: day(1) });
    expect(badge(h, "first-win")).toMatchObject({ earned: true, earnedAt: day(2) });
    expect(badge([m(1, "tarot", false)], "first-win")).toMatchObject({ earned: false, progress: { current: 0, target: 1 } });
  });

  it("habitué à 10 parties, avec la date de la 10e", () => {
    const h = Array.from({ length: 10 }, (_, i) => m(i + 1, "tarot", false));
    expect(badge(h.slice(0, 9), "regular")).toMatchObject({ earned: false, progress: { current: 9, target: 10 } });
    expect(badge(h, "regular")).toMatchObject({ earned: true, earnedAt: day(10) });
  });

  it("l'avancement est plafonné à l'objectif", () => {
    const h = Array.from({ length: 15 }, (_, i) => m(i + 1, "tarot", false));
    expect(badge(h, "regular").progress).toEqual({ current: 10, target: 10 });
  });

  it("l'ordre de l'historique fourni n'a pas d'importance", () => {
    const h = [m(3, "tarot", true), m(1, "tarot", true), m(2, "tarot", true)];
    expect(badge(h, "streak")).toMatchObject({ earned: true, earnedAt: day(3) });
  });

  describe("série de victoires", () => {
    it("3 victoires de suite, tous jeux confondus", () => {
      const h = [m(1, "tarot", true), m(2, "skull-king", true), m(3, "loup-garou", true)];
      expect(badge(h, "streak")).toMatchObject({ earned: true, earnedAt: day(3) });
    });
    it("une défaite casse la série", () => {
      const h = [m(1, "tarot", true), m(2, "tarot", true), m(3, "tarot", false), m(4, "tarot", true), m(5, "tarot", true)];
      expect(badge(h, "streak")).toMatchObject({ earned: false, progress: { current: 2, target: 3 } });
    });
    it("garde la meilleure série passée même si la série actuelle est plus courte", () => {
      const h = [m(1, "tarot", true), m(2, "tarot", true), m(3, "tarot", true), m(4, "tarot", false), m(5, "tarot", true)];
      expect(badge(h, "streak")).toMatchObject({ earned: true, earnedAt: day(3) });
    });
  });

  it("touche-à-tout : un point par jeu essayé", () => {
    expect(badge([m(1, "tarot", false), m(2, "tarot", false)], "all-rounder").progress.current).toBe(1);
    // Un jeu de chaque : le badge est obtenu à la date du dernier jeu du catalogue essayé.
    const h = GAMES.map((g, i) => m(i + 1, g.slug, false));
    expect(badge(h, "all-rounder")).toMatchObject({ earned: true, earnedAt: day(GAMES.length) });
    expect(badge(h.slice(0, -1), "all-rounder").earned).toBe(false);
  });

  it("maîtres de jeu : 5 victoires dans CE jeu", () => {
    const tarot = Array.from({ length: 5 }, (_, i) => m(i + 1, "tarot", true));
    expect(badge(tarot, "master-tarot")).toMatchObject({ earned: true, earnedAt: day(5) });
    expect(badge(tarot, "master-skull-king")).toMatchObject({ earned: false, progress: { current: 0, target: 5 } });
    const mixed = [...tarot.slice(0, 4), m(9, "skull-king", true)];
    expect(badge(mixed, "master-tarot").earned).toBe(false);
  });

  it("loup rusé : seulement une victoire dans le camp des loups", () => {
    expect(badge([m(1, "loup-garou", true, "loup")], "sly-wolf").earned).toBe(true);
    expect(badge([m(1, "loup-garou", false, "loup")], "sly-wolf").earned).toBe(false);
    expect(badge([m(1, "loup-garou", true, "villageois")], "sly-wolf").earned).toBe(false);
  });

  it("champion de saison : débloqué par un titre, sans date", () => {
    expect(badge([], "season-champion")).toMatchObject({ earned: false });
    expect(badge([], "season-champion", ["2026-T3"])).toMatchObject({ earned: true, earnedAt: null, progress: { current: 1, target: 1 } });
  });

  it("ne modifie pas l'historique reçu", () => {
    const h = [m(2, "tarot", true), m(1, "tarot", true)];
    computeBadges(h);
    expect(h.map((x) => x.finishedAt)).toEqual([day(2), day(1)]);
  });
});
