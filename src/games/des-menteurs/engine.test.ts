import { describe, expect, it } from "vitest";
import {
  act, alive, countFace, createGame, finalRanking, isValidBid, kick, minimalRaise, totalDice, viewFor,
  type DiceState,
} from "./engine";

const seeded = (seed: number) => {
  let x = seed;
  return () => ((x = (x * 1664525 + 1013904223) % 4294967296) / 4294967296);
};
const IDS = ["a", "b", "c", "d"];
const names = Object.fromEntries(IDS.map((i) => [i, i.toUpperCase()]));
const make = (ids = IDS, seed = 1) => createGame({ playerIds: ids, names, hostId: ids[0], rng: seeded(seed) });
const ok = (r: ReturnType<typeof act>) => {
  if (!r.ok) throw new Error(r.error);
  return r.state;
};
/** Force des dés connus pour tester les décomptes. */
const withHands = (s: DiceState, hands: Record<string, number[]>): DiceState => ({
  ...s,
  hands,
  dice: Object.fromEntries(s.order.map((id) => [id, hands[id]?.length ?? 0])),
});

describe("création", () => {
  it("5 dés chacun, lancés en secret, le premier commence", () => {
    const s = make();
    expect(totalDice(s)).toBe(20);
    expect(s.turn).toBe("a");
    expect(Object.values(s.hands).every((h) => h.length === 5 && h.every((d) => d >= 1 && d <= 6))).toBe(true);
  });
  it("refuse 1 ou 9 joueurs, ou des doublons", () => {
    expect(() => make(["a"])).toThrow();
    expect(() => make(["a", "b", "c", "d", "e", "f", "g", "h", "i"])).toThrow();
    expect(() => make(["a", "a"])).toThrow();
  });
});

describe("annonces", () => {
  it("surenchère : plus de dés, ou autant avec une face plus haute", () => {
    const cur = { qty: 3, face: 4 };
    expect(isValidBid(cur, 4, 2, 20)).toBe(true);
    expect(isValidBid(cur, 3, 5, 20)).toBe(true);
    expect(isValidBid(cur, 3, 4, 20)).toBe(false);
    expect(isValidBid(cur, 3, 3, 20)).toBe(false);
    expect(isValidBid(cur, 2, 6, 20)).toBe(false);
  });
  it("pas de 1 (jokers), pas de face inconnue, pas plus que les dés en jeu", () => {
    expect(isValidBid(null, 1, 1, 20)).toBe(false);
    expect(isValidBid(null, 1, 7, 20)).toBe(false);
    expect(isValidBid(null, 0, 3, 20)).toBe(false);
    expect(isValidBid(null, 21, 3, 20)).toBe(false);
    expect(isValidBid(null, 2.5, 3, 20)).toBe(false);
    expect(isValidBid(null, 20, 6, 20)).toBe(true);
  });
  it("plus petite surenchère, et plus aucune au plafond", () => {
    expect(minimalRaise(null, 20)).toEqual({ qty: 1, face: 2 });
    expect(minimalRaise({ qty: 3, face: 4 }, 20)).toEqual({ qty: 3, face: 5 });
    expect(minimalRaise({ qty: 3, face: 6 }, 20)).toEqual({ qty: 4, face: 2 });
    expect(minimalRaise({ qty: 20, face: 6 }, 20)).toBeNull();
  });
  it("tour par tour : l'annonce passe au suivant, mauvais joueur refusé", () => {
    let s = make();
    expect(act(s, "b", { type: "bid", qty: 1, face: 2 }).ok).toBe(false);
    s = ok(act(s, "a", { type: "bid", qty: 2, face: 3 }));
    expect(s.turn).toBe("b");
    expect(s.bid).toEqual({ by: "a", qty: 2, face: 3 });
    expect(act(s, "b", { type: "bid", qty: 2, face: 3 }).ok).toBe(false);
    expect(act(s, "a", { type: "bid", qty: 3, face: 3 }).ok).toBe(false);
  });
  it("on ne peut pas contester sans annonce", () => {
    expect(act(make(), "a", { type: "challenge" }).ok).toBe(false);
  });
  it("un inconnu ne peut pas jouer", () => {
    expect(act(make(), "zzz", { type: "bid", qty: 1, face: 2 }).ok).toBe(false);
  });
});

describe("décompte et jokers", () => {
  it("les 1 comptent pour n'importe quelle face", () => {
    expect(countFace({ a: [1, 3, 3, 5, 6], b: [3, 1, 2, 2, 4] }, 3)).toBe(5);
    expect(countFace({ a: [1, 1, 1, 1, 1] }, 6)).toBe(5);
    expect(countFace({ a: [2, 2, 4] }, 6)).toBe(0);
  });
});

describe("contestation", () => {
  const base = () => {
    const s = withHands(make(["a", "b", "c"]), { a: [2, 2, 3, 4, 5], b: [2, 1, 6, 6, 6], c: [4, 4, 4, 5, 5] });
    return s;
  };

  it("annonce fausse : l'annonceur perd un dé et commence la manche suivante", () => {
    let s = ok(act(base(), "a", { type: "bid", qty: 6, face: 2 })); // il n'y a que 4 « 2 » (3 + 1 joker)
    s = ok(act(s, "b", { type: "challenge" }));
    expect(s.reveal).toMatchObject({ challenger: "b", bidder: "a", count: 4, loser: "a" });
    expect(s.dice.a).toBe(4);
    expect(s.phase).toBe("reveal");
    expect(s.reveal!.hands.b).toEqual([2, 1, 6, 6, 6]);
    s = ok(act(s, "c", { type: "next" }, seeded(9)));
    expect(s.phase).toBe("bidding");
    expect(s.turn).toBe("a");
    expect(s.round).toBe(2);
    expect(s.hands.a).toHaveLength(4);
    expect(s.bid).toBeNull();
  });

  it("annonce juste (jokers compris) : celui qui conteste perd un dé et commence", () => {
    let s = ok(act(base(), "a", { type: "bid", qty: 4, face: 2 }));
    s = ok(act(s, "b", { type: "challenge" }));
    expect(s.reveal).toMatchObject({ count: 4, loser: "b" });
    expect(s.dice.b).toBe(4);
    s = ok(act(s, "a", { type: "next" }, seeded(9)));
    expect(s.turn).toBe("b");
  });

  it("on ne peut plus annoncer pendant le dévoilement, ni lancer hors dévoilement", () => {
    const s0 = base();
    expect(act(s0, "a", { type: "next" }).ok).toBe(false);
    let s = ok(act(s0, "a", { type: "bid", qty: 4, face: 2 }));
    s = ok(act(s, "b", { type: "challenge" }));
    expect(act(s, "c", { type: "bid", qty: 5, face: 2 }).ok).toBe(false);
    expect(act(s, "c", { type: "challenge" }).ok).toBe(false);
  });

  it("l'état d'origine n'est jamais modifié", () => {
    const s0 = base();
    const snapshot = JSON.stringify(s0);
    act(s0, "a", { type: "bid", qty: 2, face: 3 });
    expect(JSON.stringify(s0)).toBe(snapshot);
  });
});

describe("élimination et fin de partie", () => {
  it("le joueur sans dé est éliminé, et la manche suivante commence chez son voisin", () => {
    // Le meneur est « c » : « a », une fois éliminé, n'a plus la main sur la partie.
    let s = withHands(createGame({ playerIds: ["a", "b", "c"], names, hostId: "c", rng: seeded(1) }), { a: [2], b: [3, 3, 3], c: [4, 4] });
    s = ok(act(s, "a", { type: "bid", qty: 3, face: 6 })); // faux
    s = ok(act(s, "b", { type: "challenge" }));
    expect(s.eliminated).toEqual(["a"]);
    expect(s.dice.a).toBe(0);
    expect(s.phase).toBe("reveal");
    expect(act(s, "a", { type: "next" }).ok).toBe(false); // éliminé : ne peut pas relancer
    s = ok(act(s, "b", { type: "next" }, seeded(4)));
    expect(s.turn).toBe("b");
    expect(alive(s)).toEqual(["b", "c"]);
    expect(s.hands.a).toBeUndefined();
  });

  it("le meneur éliminé peut quand même relancer la manche", () => {
    let s = withHands(make(["a", "b", "c"]), { a: [2], b: [3, 3, 3], c: [4, 4] });
    s = ok(act(s, "a", { type: "bid", qty: 3, face: 6 }));
    s = ok(act(s, "b", { type: "challenge" }));
    expect(act(s, "a", { type: "next" }, seeded(4)).ok).toBe(true);
  });

  it("dernier joueur en lice : victoire, classement dans l'ordre inverse des éliminations", () => {
    let s = withHands(make(["a", "b", "c"]), { a: [2], b: [3], c: [4, 4] });
    s = ok(act(s, "a", { type: "bid", qty: 3, face: 6 }));
    s = ok(act(s, "b", { type: "challenge" })); // a éliminé
    s = ok(act(s, "b", { type: "next" }, seeded(2)));
    expect(s.turn).toBe("b");
    s = ok(act(s, "b", { type: "bid", qty: 3, face: 6 }));
    s = ok(act(s, "c", { type: "challenge" })); // b éliminé
    expect(s.phase).toBe("over");
    expect(s.winners).toEqual(["c"]);
    expect(finalRanking(s)).toEqual({ c: 1, b: 2, a: 3 });
    expect(act(s, "c", { type: "next" }).ok).toBe(false);
  });
});

describe("meneur : retirer un joueur absent", () => {
  it("retire celui dont c'est le tour et relance la manche chez le suivant", () => {
    let s = make();
    s = ok(act(s, "a", { type: "bid", qty: 2, face: 3 })); // tour de b
    s = ok(kick(s, "a", seeded(5)));
    expect(s.eliminated).toEqual(["b"]);
    expect(s.turn).toBe("c");
    expect(s.bid).toBeNull();
    expect(s.round).toBe(2);
    expect(totalDice(s)).toBe(15);
  });
  it("réservé au meneur, et seulement pendant les annonces", () => {
    const s = make();
    expect(kick(s, "b").ok).toBe(false);
    let t = ok(act(s, "a", { type: "bid", qty: 1, face: 2 }));
    t = ok(act(t, "b", { type: "challenge" }));
    expect(kick(t, "a").ok).toBe(false);
  });
  it("à deux joueurs, retirer l'absent donne la victoire à l'autre", () => {
    let s = make(["a", "b"]);
    s = ok(act(s, "a", { type: "bid", qty: 1, face: 2 }));
    s = ok(kick(s, "a"));
    expect(s.phase).toBe("over");
    expect(s.winners).toEqual(["a"]);
    expect(finalRanking(s)).toEqual({ a: 1, b: 2 });
  });
});

describe("vue par joueur", () => {
  it("chacun ne voit que ses propres dés avant le dévoilement", () => {
    const s = make();
    const v = viewFor(s, "b");
    expect(v.myHand).toEqual(s.hands.b);
    const json = JSON.stringify(v);
    expect(json).not.toContain(JSON.stringify(s.hands.a));
    expect(v.reveal).toBeNull();
    expect(v.players.map((p) => p.dice)).toEqual([5, 5, 5, 5]);
    expect(v.canKick).toBe(false);
    expect(viewFor(s, "a").canKick).toBe(true);
  });
  it("après un défi, tout le monde voit les dés de tous", () => {
    let s = make();
    s = ok(act(s, "a", { type: "bid", qty: 3, face: 4 }));
    s = ok(act(s, "b", { type: "challenge" }));
    const v = viewFor(s, "c");
    expect(v.reveal?.hands.a).toEqual(s.reveal!.hands.a);
    expect(v.phase).toBe("reveal");
  });
  it("un spectateur n'a pas de dés, le classement n'apparaît qu'à la fin", () => {
    const s = make();
    const v = viewFor(s, "host-spectateur");
    expect(v.isPlayer).toBe(false);
    expect(v.myHand).toEqual([]);
    expect(v.ranking).toBeNull();
  });
});

describe("parties complètes aléatoires", () => {
  const play = (n: number, seed: number) => {
    const rng = seeded(seed);
    const ids = ["p1", "p2", "p3", "p4", "p5", "p6", "p7", "p8"].slice(0, n);
    let s = createGame({ playerIds: ids, names: Object.fromEntries(ids.map((i) => [i, i])), hostId: ids[0], rng });
    for (let guard = 0; guard < 5000 && s.phase !== "over"; guard++) {
      if (s.phase === "reveal") {
        s = ok(act(s, alive(s)[0], { type: "next" }, rng));
        continue;
      }
      const me = s.turn!;
      const total = totalDice(s);
      const raise = minimalRaise(s.bid, total);
      const wantChallenge = s.bid && (!raise || s.bid.qty > total / 2 || rng() < 0.3);
      s = wantChallenge ? ok(act(s, me, { type: "challenge" }, rng)) : ok(act(s, me, { type: "bid", ...raise! }, rng));
      // Les dés restent cohérents avec les compteurs.
      if (s.phase === "bidding") for (const id of alive(s)) expect(s.hands[id]).toHaveLength(s.dice[id]);
    }
    return s;
  };

  it("se termine toujours avec un seul vainqueur et un classement complet", () => {
    for (let n = 2; n <= 8; n++) {
      for (let seed = 1; seed <= 12; seed++) {
        const s = play(n, seed * 7 + n);
        expect(s.phase).toBe("over");
        expect(s.winners).toHaveLength(1);
        expect(alive(s)).toEqual(s.winners);
        const ranks = finalRanking(s);
        expect(Object.values(ranks).sort()).toEqual(Array.from({ length: n }, (_, i) => i + 1).sort());
        expect(s.eliminated).toHaveLength(n - 1);
      }
    }
  });
});
