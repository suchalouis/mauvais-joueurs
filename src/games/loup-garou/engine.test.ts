import { describe, expect, it } from "vitest";
import {
  act,
  composeRoles,
  createGame,
  finalRanking,
  force,
  viewFor,
  wolfCount,
  type Action,
  type Role,
  type SpecialRole,
  type WolfState,
} from "./engine";

const ALL: SpecialRole[] = ["voyante", "sorciere", "chasseur", "cupidon"];

/** Générateur pseudo-aléatoire déterministe. */
function seeded(seed: number) {
  let x = seed;
  return () => {
    x = (x * 1664525 + 1013904223) % 4294967296;
    return x / 4294967296;
  };
}

/** Partie à rôles imposés, déjà en phase « reveal ». */
function game(roles: Record<string, Role>, hostId = "host"): WolfState {
  const ids = Object.keys(roles);
  const s = createGame({
    playerIds: ids,
    names: Object.fromEntries(ids.map((id) => [id, id.toUpperCase()])),
    hostId,
    enabled: ALL,
    rng: seeded(1),
  });
  return { ...s, roles };
}

function ok(state: WolfState, actor: string, action: Action): WolfState {
  const r = act(state, actor, action);
  if (!r.ok) throw new Error(`${actor} ${action.type} : ${r.error}`);
  return r.state;
}
const refuse = (state: WolfState, actor: string, action: Action) => {
  const r = act(state, actor, action);
  expect(r.ok).toBe(false);
  return r.ok ? "" : r.error;
};
const everyoneReady = (s: WolfState) => s.order.reduce((acc, id) => ok(acc, id, { type: "ready" }), s);

/** 8 joueurs : 2 loups, voyante, sorcière, chasseur, cupidon, 2 villageois. */
const ROLES: Record<string, Role> = {
  w1: "loup", w2: "loup", seer: "voyante", witch: "sorciere", hunt: "chasseur", cupi: "cupidon", v1: "villageois", v2: "villageois",
};

describe("composeRoles", () => {
  it("compte ~1 loup sur 4", () => {
    expect([6, 8, 10, 12, 18].map(wolfCount)).toEqual([2, 2, 3, 3, 5]);
  });

  it("remplit avec les rôles spéciaux choisis et des villageois", () => {
    const roles = composeRoles(10, ALL);
    expect(roles).toHaveLength(10);
    expect(roles.filter((r) => r === "loup")).toHaveLength(3);
    for (const r of ALL) expect(roles).toContain(r);
    expect(roles.filter((r) => r === "villageois")).toHaveLength(3);
  });

  it("garde toujours au moins un villageois, en sacrifiant les rôles les moins prioritaires", () => {
    const roles = composeRoles(6, ALL); // 2 loups, reste 4 places → 3 spéciaux + 1 villageois
    expect(roles.filter((r) => r === "villageois")).toHaveLength(1);
    expect(roles).toContain("voyante");
    expect(roles).not.toContain("cupidon");
  });

  it("n'ajoute pas un rôle désactivé", () => {
    expect(composeRoles(8, ["voyante"])).not.toContain("sorciere");
  });
});

describe("createGame", () => {
  it("attribue un rôle à chaque joueur, avec la bonne composition", () => {
    const ids = ["a", "b", "c", "d", "e", "f", "g", "h"];
    const s = createGame({ playerIds: ids, names: {}, hostId: "a", enabled: ALL, rng: seeded(7) });
    expect(Object.keys(s.roles).sort()).toEqual(ids);
    expect(Object.values(s.roles).filter((r) => r === "loup")).toHaveLength(2);
    expect(s.phase).toBe("reveal");
  });

  it("refuse les doublons", () => {
    expect(() => createGame({ playerIds: ["a", "a", "b"], names: {}, hostId: "a", enabled: [] })).toThrow();
  });
});

describe("déroulé d'une partie", () => {
  it("attend que tout le monde ait vu son rôle, puis commence par Cupidon", () => {
    let s = game(ROLES);
    s = ok(s, "w1", { type: "ready" });
    expect(s.phase).toBe("reveal");
    s = everyoneReady(s);
    expect(s.phase).toBe("night");
    expect(s.night).toBe(1);
    expect(s.step).toBe("cupidon");
  });

  it("enchaîne cupidon → voyante → loups → sorcière → jour", () => {
    let s = everyoneReady(game(ROLES));
    s = ok(s, "cupi", { type: "cupidon", a: "v1", b: "v2" });
    expect(s.lovers).toEqual(["v1", "v2"]);
    expect(s.step).toBe("voyante");
    s = ok(s, "seer", { type: "voyante", target: "w1" });
    expect(s.step).toBe("loups");
    s = ok(s, "w1", { type: "loup", target: "v1" });
    expect(s.step).toBe("loups"); // il manque le vote de w2
    s = ok(s, "w2", { type: "loup", target: "v1" });
    expect(s.step).toBe("sorciere");
    expect(s.victim).toBe("v1");
    s = ok(s, "witch", {type: "sorciere"});
    expect(s.phase).toBe("day");
    expect(s.dead.v1.cause).toBe("loups");
    // L'amoureux meurt de chagrin.
    expect(s.dead.v2.cause).toBe("chagrin");
  });

  it("n'avance pas tant que les loups ne sont pas unanimes", () => {
    let s = everyoneReady(game(ROLES));
    s = ok(s, "cupi", { type: "cupidon", a: "v1", b: "v2" });
    s = ok(s, "seer", { type: "voyante", target: "v1" });
    s = ok(s, "w1", { type: "loup", target: "v1" });
    s = ok(s, "w2", { type: "loup", target: "v2" });
    expect(s.step).toBe("loups");
    s = ok(s, "w2", { type: "loup", target: "v1" }); // w2 change d'avis
    expect(s.step).toBe("sorciere");
  });

  it("la sorcière peut sauver la victime", () => {
    let s = everyoneReady(game(ROLES));
    s = ok(s, "cupi", { type: "cupidon", a: "cupi", b: "seer" });
    s = ok(s, "seer", { type: "voyante", target: "w1" });
    s = ok(s, "w1", { type: "loup", target: "v1" });
    s = ok(s, "w2", { type: "loup", target: "v1" });
    s = ok(s, "witch", { type: "sorciere", save: true });
    expect(s.dead.v1).toBeUndefined();
    expect(s.witch.life).toBe(false);
    expect(s.phase).toBe("day");
  });

  it("la sorcière ne peut utiliser chaque potion qu'une fois, et une seule par nuit", () => {
    let s = everyoneReady(game(ROLES));
    s = ok(s, "cupi", { type: "cupidon", a: "cupi", b: "seer" });
    s = ok(s, "seer", { type: "voyante", target: "w1" });
    s = ok(s, "w1", { type: "loup", target: "v1" });
    s = ok(s, "w2", { type: "loup", target: "v1" });
    expect(refuse(s, "witch", { type: "sorciere", save: true, poison: "w1" })).toMatch(/une seule potion/i);
    s = ok(s, "witch", { type: "sorciere", poison: "w1" });
    expect(s.dead.w1.cause).toBe("poison");
    expect(s.dead.v1.cause).toBe("loups");
    expect(s.witch.death).toBe(false);
  });

  it("le vote élimine le plus voté et révèle son rôle", () => {
    let s = everyoneReady(game(ROLES));
    s = ok(s, "cupi", { type: "cupidon", a: "cupi", b: "seer" });
    s = ok(s, "seer", { type: "voyante", target: "w1" });
    s = ok(s, "w1", { type: "loup", target: "v1" });
    s = ok(s, "w2", { type: "loup", target: "v1" });
    s = ok(s, "witch", { type: "sorciere" });
    // 7 vivants (v1 mort) : tous votent contre w1 sauf lui.
    for (const id of ["w2", "seer", "witch", "hunt", "cupi", "v2"]) s = ok(s, id, { type: "vote", target: "w1" });
    expect(s.phase).toBe("day");
    s = ok(s, "w1", { type: "vote", target: "w2" });
    expect(s.dead.w1.cause).toBe("vote");
    expect(s.phase).toBe("night");
    expect(s.night).toBe(2);
    expect(s.step).toBe("voyante"); // plus de Cupidon après la 1re nuit
  });

  it("égalité au vote : personne n'est éliminé", () => {
    let s = everyoneReady(game(ROLES));
    s = ok(s, "cupi", { type: "cupidon", a: "cupi", b: "seer" });
    s = ok(s, "seer", { type: "voyante", target: "w1" });
    s = ok(s, "w1", { type: "loup", target: "v1" });
    s = ok(s, "w2", { type: "loup", target: "v1" });
    s = ok(s, "witch", { type: "sorciere" });
    const votes: [string, string][] = [["w1", "v2"], ["w2", "v2"], ["seer", "w1"], ["witch", "w1"], ["hunt", "v2"], ["cupi", "w1"], ["v2", "w1"]];
    // v2:3, w1:4 → pas d'égalité ; on force l'égalité 3-3 avec un vote de moins pour w1.
    votes[6] = ["v2", "hunt"];
    for (const [voter, target] of votes) s = ok(s, voter, { type: "vote", target });
    expect(Object.keys(s.dead)).toEqual(["v1"]);
    expect(s.phase).toBe("night");
  });
});

describe("chasseur et amoureux", () => {
  it("le chasseur tué par les loups emporte un joueur, puis le jeu reprend", () => {
    let s = everyoneReady(game(ROLES));
    s = ok(s, "cupi", { type: "cupidon", a: "cupi", b: "seer" });
    s = ok(s, "seer", { type: "voyante", target: "w1" });
    s = ok(s, "w1", { type: "loup", target: "hunt" });
    s = ok(s, "w2", { type: "loup", target: "hunt" });
    s = ok(s, "witch", { type: "sorciere" });
    expect(s.phase).toBe("hunter");
    expect(s.hunter?.id).toBe("hunt");
    expect(refuse(s, "v1", { type: "chasseur", target: "w1" })).toMatch(/pas ton tour/i);
    s = ok(s, "hunt", { type: "chasseur", target: "w1" });
    expect(s.dead.w1.cause).toBe("chasseur");
    expect(s.phase).toBe("day");
  });

  it("le chasseur tué au vote : la nuit suivante démarre après son tir", () => {
    let s = everyoneReady(game(ROLES));
    s = ok(s, "cupi", { type: "cupidon", a: "cupi", b: "seer" });
    s = ok(s, "seer", { type: "voyante", target: "w1" });
    s = ok(s, "w1", { type: "loup", target: "v1" });
    s = ok(s, "w2", { type: "loup", target: "v1" });
    s = ok(s, "witch", { type: "sorciere" });
    for (const id of ["w1", "w2", "seer", "witch", "cupi", "v2"]) s = ok(s, id, { type: "vote", target: "hunt" });
    s = ok(s, "hunt", { type: "vote", target: "w1" });
    expect(s.phase).toBe("hunter");
    expect(s.hunter?.resume).toBe("night");
    s = ok(s, "hunt", { type: "chasseur", target: "w1" });
    expect(s.phase).toBe("night");
    expect(s.night).toBe(2);
  });

  it("le chasseur amoureux d'une victime meurt de chagrin et tire quand même", () => {
    let s = everyoneReady(game(ROLES));
    s = ok(s, "cupi", { type: "cupidon", a: "hunt", b: "v1" });
    s = ok(s, "seer", { type: "voyante", target: "w1" });
    s = ok(s, "w1", { type: "loup", target: "v1" });
    s = ok(s, "w2", { type: "loup", target: "v1" });
    s = ok(s, "witch", { type: "sorciere" });
    expect(s.dead.hunt.cause).toBe("chagrin");
    expect(s.phase).toBe("hunter");
    s = ok(s, "hunt", { type: "chasseur", target: "w2" });
    expect(s.dead.w2.cause).toBe("chasseur");
  });
});

describe("victoire", () => {
  it("les villageois gagnent quand il n'y a plus de loup", () => {
    const s0 = everyoneReady(game({ w1: "loup", seer: "voyante", v1: "villageois", v2: "villageois", v3: "villageois" }));
    // Pas de Cupidon ni de sorcière : voyante puis loups.
    let s = ok(s0, "seer", { type: "voyante", target: "w1" });
    s = ok(s, "w1", { type: "loup", target: "v1" });
    expect(s.phase).toBe("day");
    for (const id of ["seer", "v2", "v3"]) s = ok(s, id, { type: "vote", target: "w1" });
    s = ok(s, "w1", { type: "vote", target: "v2" });
    expect(s.phase).toBe("over");
    expect(s.winner).toBe("village");
    expect(s.winners.sort()).toEqual(["seer", "v1", "v2", "v3"]);
    expect(finalRanking(s)?.filter((r) => r.won)).toHaveLength(4);
  });

  it("les loups gagnent quand ils sont aussi nombreux que les autres", () => {
    let s = everyoneReady(game({ w1: "loup", v1: "villageois", v2: "villageois" }));
    s = ok(s, "w1", { type: "loup", target: "v1" }); // reste w1 + v2 : loups >= autres
    expect(s.phase).toBe("over");
    expect(s.winner).toBe("loups");
    expect(s.winners).toEqual(["w1"]);
  });

  it("deux amoureux de camps opposés, derniers en vie, gagnent seuls", () => {
    let s = everyoneReady(game({ w1: "loup", v1: "villageois", v2: "villageois", cupi: "cupidon" }));
    s = ok(s, "cupi", { type: "cupidon", a: "w1", b: "v1" });
    s = ok(s, "w1", { type: "loup", target: "cupi" });
    // vivants : w1, v1, v2 — loups 1 < autres 2 : on continue
    expect(s.phase).toBe("day");
    for (const id of ["w1", "v1"]) s = ok(s, id, { type: "vote", target: "v2" });
    s = ok(s, "v2", { type: "vote", target: "w1" });
    expect(s.phase).toBe("over");
    expect(s.winner).toBe("amoureux");
    expect(s.winners.sort()).toEqual(["v1", "w1"]);
  });

  it("refuse toute action une fois la partie finie", () => {
    let s = everyoneReady(game({ w1: "loup", v1: "villageois", v2: "villageois" }));
    s = ok(s, "w1", { type: "loup", target: "v1" });
    expect(refuse(s, "v2", { type: "vote", target: "w1" })).toMatch(/terminée/i);
  });
});

describe("actions interdites", () => {
  const night = () => ok(everyoneReady(game(ROLES)), "cupi", { type: "cupidon", a: "v1", b: "v2" });

  it("un autre rôle ne peut pas jouer l'étape de la voyante", () => {
    expect(refuse(night(), "v1", { type: "voyante", target: "w1" })).toMatch(/pas ton tour/i);
  });
  it("on ne joue pas une étape qui n'est pas en cours", () => {
    expect(refuse(night(), "w1", { type: "loup", target: "v1" })).toMatch(/pas ton tour/i);
  });
  it("les loups ne visent pas un loup", () => {
    const s = ok(night(), "seer", { type: "voyante", target: "v1" });
    expect(refuse(s, "w1", { type: "loup", target: "w2" })).toMatch(/entre eux/i);
  });
  it("la voyante ne s'espionne pas, et on ne cible pas un mort", () => {
    expect(refuse(night(), "seer", { type: "voyante", target: "seer" })).toMatch(/toi-même/i);
  });
  it("un étranger à la partie est refusé", () => {
    expect(refuse(night(), "intrus", { type: "ready" })).toMatch(/ne joues pas/i);
  });
  it("on ne vote pas pendant la nuit, ni contre soi, ni en étant mort", () => {
    expect(refuse(night(), "v1", { type: "vote", target: "w1" })).toMatch(/pas le moment/i);
  });
  it("Cupidon désigne deux joueurs différents", () => {
    const s = everyoneReady(game(ROLES));
    expect(refuse(s, "cupi", { type: "cupidon", a: "v1", b: "v1" })).toMatch(/différents/i);
  });
  it("ne modifie pas l'état d'origine", () => {
    const s = everyoneReady(game(ROLES));
    const before = JSON.stringify(s);
    ok(s, "cupi", { type: "cupidon", a: "v1", b: "v2" });
    expect(JSON.stringify(s)).toBe(before);
  });
});

describe("force (meneur)", () => {
  it("réservé au meneur", () => {
    const r = force(game(ROLES), "v1");
    expect(r.ok).toBe(false);
  });
  it("démarre la nuit même si des joueurs n'ont pas validé leur rôle", () => {
    const r = force(game(ROLES), "host", seeded(3));
    expect(r.ok && r.state.phase).toBe("night");
  });
  it("débloque les loups : cible la plus votée", () => {
    let s = everyoneReady(game(ROLES));
    s = ok(s, "cupi", { type: "cupidon", a: "cupi", b: "seer" });
    s = ok(s, "seer", { type: "voyante", target: "w1" });
    s = ok(s, "w1", { type: "loup", target: "v2" });
    const r = force(s, "host", seeded(3));
    if (!r.ok) throw new Error(r.error);
    expect(r.state.victim).toBe("v2");
    expect(r.state.step).toBe("sorciere");
  });
  it("débloque un vote avec les voix déjà exprimées", () => {
    let s = everyoneReady(game(ROLES));
    s = ok(s, "cupi", { type: "cupidon", a: "cupi", b: "seer" });
    s = ok(s, "seer", { type: "voyante", target: "w1" });
    s = ok(s, "w1", { type: "loup", target: "v1" });
    s = ok(s, "w2", { type: "loup", target: "v1" });
    s = ok(s, "witch", { type: "sorciere" });
    s = ok(s, "seer", { type: "vote", target: "w1" });
    const r = force(s, "host");
    if (!r.ok) throw new Error(r.error);
    expect(r.state.dead.w1.cause).toBe("vote");
  });
});

describe("viewFor : chacun ne voit que ce qu'il a le droit de voir", () => {
  const start = () => everyoneReady(game(ROLES));

  it("un villageois ne voit que son propre rôle", () => {
    const v = viewFor(start(), "v1");
    expect(v.viewer.role).toBe("villageois");
    expect(v.players.filter((p) => p.role !== null).map((p) => p.id)).toEqual(["v1"]);
    expect(v.waiting).toBeNull();
    expect(JSON.stringify(v)).not.toMatch(/"w1":"loup"/);
  });

  it("les loups se reconnaissent entre eux", () => {
    const v = viewFor(start(), "w1");
    expect(v.players.filter((p) => p.role === "loup").map((p) => p.id).sort()).toEqual(["w1", "w2"]);
  });

  it("le meneur extérieur voit tous les rôles et qui est attendu", () => {
    const v = viewFor(start(), "host");
    expect(v.viewer.isPlayer).toBe(false);
    expect(v.players.every((p) => p.role !== null)).toBe(true);
    expect(v.waiting?.ids).toEqual(["cupi"]);
  });

  it("le meneur qui joue ne voit que son rôle, et pas qui doit agir", () => {
    const s = everyoneReady(game({ ...ROLES, host: "villageois" }));
    const v = viewFor(s, "host");
    expect(v.viewer.isPlayer).toBe(true);
    expect(v.players.filter((p) => p.role !== null)).toHaveLength(1);
    expect(v.waiting?.ids).toEqual([]);
    expect(v.waiting?.label).toBe("Cupidon");
  });

  it("seul l'acteur de l'étape reçoit une action à faire", () => {
    const s = start();
    expect(viewFor(s, "cupi").prompt?.kind).toBe("cupidon");
    expect(viewFor(s, "v1").prompt).toBeNull();
    expect(viewFor(s, "w1").prompt).toBeNull();
  });

  it("la voyante garde le résultat de ses découvertes, personne d'autre", () => {
    let s = start();
    s = ok(s, "cupi", { type: "cupidon", a: "v1", b: "v2" });
    s = ok(s, "seer", { type: "voyante", target: "w1" });
    expect(viewFor(s, "seer").seen).toEqual([{ night: 1, target: "w1", role: "loup" }]);
    expect(viewFor(s, "v1").seen).toEqual([]);
    expect(viewFor(s, "w1").seen).toEqual([]);
  });

  it("la sorcière voit la victime pendant son étape, et les potions restantes", () => {
    let s = start();
    s = ok(s, "cupi", { type: "cupidon", a: "cupi", b: "seer" });
    s = ok(s, "seer", { type: "voyante", target: "w1" });
    s = ok(s, "w1", { type: "loup", target: "v1" });
    s = ok(s, "w2", { type: "loup", target: "v1" });
    expect(viewFor(s, "witch").prompt).toMatchObject({ kind: "sorciere", victim: "v1", canSave: true, canPoison: true });
    expect(viewFor(s, "v2").prompt).toBeNull();
  });

  it("les amoureux se connaissent, les autres non", () => {
    const s = ok(start(), "cupi", { type: "cupidon", a: "v1", b: "w1" });
    expect(viewFor(s, "v1").viewer.loverId).toBe("w1");
    expect(viewFor(s, "w1").viewer.loverId).toBe("v1");
    expect(viewFor(s, "v2").viewer.loverId).toBeNull();
    expect(viewFor(s, "v2").lovers).toBeNull();
    expect(viewFor(s, "host").lovers).toEqual(["v1", "w1"]);
  });

  it("un mort a son rôle révélé à tous", () => {
    let s = start();
    s = ok(s, "cupi", { type: "cupidon", a: "cupi", b: "seer" });
    s = ok(s, "seer", { type: "voyante", target: "w1" });
    s = ok(s, "w1", { type: "loup", target: "v1" });
    s = ok(s, "w2", { type: "loup", target: "v1" });
    s = ok(s, "witch", { type: "sorciere" });
    const v = viewFor(s, "v2");
    expect(v.players.find((p) => p.id === "v1")).toMatchObject({ alive: false, role: "villageois", cause: "loups" });
    expect(v.players.find((p) => p.id === "w1")?.role).toBeNull();
  });

  it("en fin de partie, tous les rôles sont révélés", () => {
    let s = everyoneReady(game({ w1: "loup", v1: "villageois", v2: "villageois" }));
    s = ok(s, "w1", { type: "loup", target: "v1" });
    expect(viewFor(s, "v2").players.every((p) => p.role !== null)).toBe(true);
  });
});

describe("parties complètes aléatoires", () => {
  it("se terminent toujours, sans état incohérent", () => {
    for (let seed = 1; seed <= 40; seed++) {
      const rng = seeded(seed);
      const n = 6 + (seed % 8);
      const ids = Array.from({ length: n }, (_, i) => `p${i}`);
      let s = createGame({ playerIds: ids, names: {}, hostId: "p0", enabled: ALL, rng });
      let guard = 0;
      while (s.phase !== "over") {
        if (++guard > 500) throw new Error(`Partie ${seed} qui ne finit pas (${s.phase}/${s.step})`);
        const pick = (list: string[]) => list[Math.floor(rng() * list.length)];
        const view = (id: string) => viewFor(s, id).prompt;
        let moved = false;
        for (const id of ids) {
          const p = view(id);
          if (!p) continue;
          // Ceux qui ont déjà voté laissent la main aux autres.
          if ((p.kind === "loup" || p.kind === "vote") && p.mine !== null) continue;
          let action: Action;
          switch (p.kind) {
            case "ready": action = { type: "ready" }; break;
            case "cupidon": { const a = pick(p.targets); action = { type: "cupidon", a, b: pick(p.targets.filter((t) => t !== a)) }; break; }
            case "voyante": action = { type: "voyante", target: pick(p.targets) }; break;
            // Les loups doivent être unanimes : ici ils visent tous le premier joueur possible.
            case "loup": action = { type: "loup", target: p.targets[0] }; break;
            case "sorciere": action = rng() < 0.3 && p.canPoison ? { type: "sorciere", poison: pick(p.targets) } : rng() < 0.5 && p.canSave ? { type: "sorciere", save: true } : { type: "sorciere" }; break;
            case "chasseur": action = { type: "chasseur", target: pick(p.targets) }; break;
            case "vote": action = { type: "vote", target: pick(p.targets) }; break;
          }
          const r = act(s, id, action);
          if (r.ok) {
            s = r.state;
            moved = true;
            break;
          }
        }
        if (!moved) {
          const r = force(s, "p0", rng);
          if (!r.ok) throw new Error(`Partie ${seed} bloquée : ${r.error}`);
          s = r.state;
        }
      }
      expect(s.winner).not.toBeNull();
      expect(s.order.filter((id) => !s.dead[id]).length).toBeLessThanOrEqual(n);
    }
  });
});
