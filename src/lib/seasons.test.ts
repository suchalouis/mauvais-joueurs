import { describe, expect, it } from "vitest";
import {
  compareSeasonsDesc,
  isPastSeason,
  isSeasonKey,
  previousSeasonKey,
  seasonKeyOf,
  seasonKeySql,
  seasonLabel,
  seasonPeriod,
} from "./seasons";

describe("seasonKeyOf", () => {
  it("donne le trimestre civil", () => {
    expect(seasonKeyOf(new Date("2026-01-15T12:00:00Z"))).toBe("2026-T1");
    expect(seasonKeyOf(new Date("2026-05-15T12:00:00Z"))).toBe("2026-T2");
    expect(seasonKeyOf(new Date("2026-08-15T12:00:00Z"))).toBe("2026-T3");
    expect(seasonKeyOf(new Date("2026-12-10T12:00:00Z"))).toBe("2026-T4");
  });

  it("compte en heure de Paris : le 31 décembre à 23h30 UTC, c'est déjà le 1er janvier à Paris", () => {
    expect(seasonKeyOf(new Date("2026-12-31T22:30:00Z"))).toBe("2026-T4"); // 23h30 à Paris (UTC+1)
    expect(seasonKeyOf(new Date("2026-12-31T23:30:00Z"))).toBe("2027-T1"); // 00h30 le 1er janvier à Paris
  });

  it("gère l'heure d'été : le 30 juin à 22h30 UTC, c'est déjà le 1er juillet à Paris", () => {
    expect(seasonKeyOf(new Date("2026-06-30T21:30:00Z"))).toBe("2026-T2"); // 23h30 à Paris (UTC+2)
    expect(seasonKeyOf(new Date("2026-06-30T22:30:00Z"))).toBe("2026-T3"); // 00h30 le 1er juillet à Paris
  });
});

describe("clés de saison", () => {
  it("reconnaît les clés valides", () => {
    expect(isSeasonKey("2026-T4")).toBe(true);
    expect(isSeasonKey("2026-T5")).toBe(false);
    expect(isSeasonKey("26-T1")).toBe(false);
    expect(isSeasonKey("tout")).toBe(false);
    expect(isSeasonKey(undefined)).toBe(false);
    expect(isSeasonKey(["2026-T1"])).toBe(false);
  });

  it("formate le libellé et la période", () => {
    expect(seasonLabel("2026-T4")).toBe("T4 2026");
    expect(seasonPeriod("2026-T4")).toBe("oct. – déc. 2026");
    expect(seasonPeriod("2027-T1")).toBe("janv. – mars 2027");
    expect(seasonPeriod("2026-T3")).toBe("juil. – sept. 2026");
  });

  it("refuse une clé invalide plutôt que de produire un libellé faux", () => {
    expect(() => seasonLabel("n'importe quoi")).toThrow();
  });

  it("trouve la saison précédente, y compris à la limite d'année", () => {
    expect(previousSeasonKey("2026-T4")).toBe("2026-T3");
    expect(previousSeasonKey("2027-T1")).toBe("2026-T4");
  });

  it("trie du plus récent au plus ancien", () => {
    expect(["2026-T2", "2027-T1", "2025-T4", "2026-T4"].sort(compareSeasonsDesc)).toEqual([
      "2027-T1", "2026-T4", "2026-T2", "2025-T4",
    ]);
  });

  it("sait si une saison est terminée", () => {
    const now = new Date("2026-12-10T12:00:00Z");
    expect(isPastSeason("2026-T3", now)).toBe(true);
    expect(isPastSeason("2026-T4", now)).toBe(false);
    expect(isPastSeason("2027-T1", now)).toBe(false);
  });
});

describe("seasonKeySql", () => {
  it("applique le même fuseau que le code", () => {
    expect(seasonKeySql("m.finished_at")).toBe(`to_char(m.finished_at at time zone 'Europe/Paris', 'YYYY-"T"Q')`);
  });
});
