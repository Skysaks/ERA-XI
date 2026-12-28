import { beforeAll, describe, expect, it } from "vitest";
import type { DraftConfig, DraftState, PlayerEra } from "@/types";
import { ALL_CLUB_ERAS, getClub, getClubEra, getPlayerEra, loadNationality } from "@/data";
import { ENGINE_VERSION, SUPPORTED_ENGINE_VERSIONS, createDraft, formationOf, getFormation, isDraftComplete, lineupPlayers, oneLeagueIds, pickOption, rngFor } from "@/engine";
import { LANGS } from "@/i18n";
import { playCup } from "@/games/cup";
import { DECADES, SIGNINGS, bestMove, decide, found, founders, memberPlayer, nextDecade, playDecade, windowOffer, type Dynasty } from "@/games/dynasty";
import { GAME_MESSAGES, gameText } from "@/games/i18n";
import { bestXI, chances, eraSide, playMatch, sideFrom } from "@/games/match";
import { careerClues, judge, mysteryPlayer } from "@/games/mystery";
import { parOfDraw } from "@/games/par";
import { emptyStore, parseStore, streak } from "@/games/store";
import { distancesFrom, threadAnswer, threadHint, threadPuzzle } from "@/games/thread";
import { allPersons, erasOf, getPerson, personIdOf, searchPersons, squadOf } from "@/games/world";

beforeAll(() => loadNationality());

const finish = (seed: string, choose: (s: DraftState) => number = () => 0): DraftState => {
  const cfg: DraftConfig = { seed, formation: "433", mode: "classic", engineVersion: ENGINE_VERSION };
  let s = createDraft(cfg);
  while (!isDraftComplete(s)) s = pickOption(s, choose(s)).state;
  return s;
};

describe("engine v8", () => {
  it("stays supported, and every earlier version still draws its own pool", () => {
    expect(SUPPORTED_ENGINE_VERSIONS).toContain("8");
    expect(SUPPORTED_ENGINE_VERSIONS).toContain("7");
    for (const seed of ["a", "b", "c"]) {
      const old = createDraft({ seed, formation: "433", mode: "classic", engineVersion: "7" });
      for (const o of old.draw.rounds) expect(getClubEra(o.clubEraId).since).toBeLessThanOrEqual(7);
    }
  });

  it("great sides come up more often, the smaller ones still turn up", () => {
    const seen = new Map<string, number>();
    for (let i = 0; i < 300; i++) for (const o of createDraft({ seed: `pull-${i}`, formation: "433", mode: "classic", engineVersion: "8" }).draw.rounds) seen.set(o.clubEraId, (seen.get(o.clubEraId) ?? 0) + 1);
    expect(seen.size).toBeGreaterThan(350);
    expect(Math.max(...seen.values()) / 300).toBeLessThan(0.25);
  });

  it("One League only offers countries that can always fill a draft", () => {
    for (const league of oneLeagueIds()) for (let i = 0; i < 40; i++) expect(() => createDraft({ seed: `l${i}`, formation: "433", mode: "oneleague", engineVersion: "8", choice: { league } })).not.toThrow();
  });
});

describe("people", () => {
  it("tells namesakes apart", () => {
    expect(getPerson("julio-cesar").position).toBe("GK");
    expect(getPerson("julio-cesar-silva").position).toBe("CB");
    expect(getPerson("toni").versions.some((v) => v.startsWith("atletico"))).toBe(false);
    for (const p of allPersons()) {
      const keepers = p.versions.filter((v) => getPlayerEra(v).positions[0] === "GK").length;
      expect(keepers === 0 || keepers === p.versions.length, p.id).toBe(true);
    }
  });

  it("finds players without their accents, the famous first", () => {
    expect(searchPersons("mbappe")[0]!.name).toContain("Mbapp");
    expect(searchPersons("ronaldo", 3).map((p) => p.id)).toContain("ronaldo");
    expect(searchPersons("zzzz")).toEqual([]);
  });
});

describe("The Thread", () => {
  it("has an answer in exactly par links, and hints stay on a shortest path", () => {
    for (let i = 0; i < 25; i++) {
      const p = threadPuzzle(`day-${i}`);
      expect(threadPuzzle(`day-${i}`)).toEqual(p);
      const answer = threadAnswer(p);
      expect(answer.length - 1).toBe(p.par);
      expect(answer.at(-1)!.person).toBe(p.to);
      answer.slice(1).forEach((s, k) => {
        expect(squadOf(s.via!)).toContain(s.person);
        expect(squadOf(s.via!)).toContain(answer[k]!.person);
      });
      const via = threadHint(p.from, p.to)!;
      const left = distancesFrom(p.to);
      expect(Math.min(...squadOf(via).map((m) => left.get(m) ?? 99))).toBe(p.par - 1);
    }
  });
});

describe("Mystery Career", () => {
  it("judges a guess honestly", () => {
    for (let i = 0; i < 25; i++) {
      const target = mysteryPlayer(`day-${i}`);
      expect(careerClues(target).length).toBe(target.versions.length);
      const same = judge(target, target);
      expect([same.country, same.position, same.period, same.team, same.rating]).toEqual(["yes", "yes", "yes", "yes", "equal"]);
    }
    const v = judge(getPerson("maradona"), getPerson("messi"));
    expect(v).toMatchObject({ country: "yes", period: "after", team: "near" });
    const mate = squadOf(erasOf(getPerson("messi"))[0]!.id).find((x) => x !== "messi")!;
    expect(judge(getPerson(mate), getPerson("messi")).team).toBe("yes");
  });
});

describe("matches and the Legends Cup", () => {
  it("fields eleven different players with a keeper, for every side", () => {
    for (const e of ALL_CLUB_ERAS) {
      const s = eraSide(e.id);
      expect(new Set(s.lineup.map((p) => p.id)).size, e.id).toBe(11);
      expect(s.lineup[getFormation(s.formation).slots.findIndex((x) => x.position === "GK")]!.positions[0], e.id).toBe("GK");
    }
  });

  it("goals, scorers and winner agree; knockouts always have one", () => {
    const a = eraSide("brazil-1970");
    const b = eraSide("spain-2010");
    const p = chances(a, b);
    expect(p.win + p.draw + p.loss).toBeCloseTo(1, 6);
    for (let i = 0; i < 300; i++) {
      const m = playMatch(a, b, rngFor(`m${i}`), true);
      expect(m.goals.length).toBe(m.score[0] + m.score[1]);
      expect(m.goals.filter((x) => x.side === 0).length).toBe(m.score[0]);
      expect(m.winner).not.toBeNull();
      expect(Boolean(m.penalties)).toBe(m.score[0] === m.score[1]);
      if (m.penalties) expect(m.penalties[0]).not.toBe(m.penalties[1]);
      if (!m.extraTime) expect(m.goals.every((x) => x.minute <= 90)).toBe(true);
    }
  });

  it("a cup is complete, repeatable and never pairs a nation with itself", () => {
    const d = finish("cup");
    const me = sideFrom("me", lineupPlayers(d) as PlayerEra[], formationOf(d));
    for (let i = 0; i < 12; i++) {
      const cup = playCup(`c${i}`, me);
      expect(playCup(`c${i}`, me)).toEqual(cup);
      expect(new Set(cup.sides.slice(1).map((s) => getClub(getClubEra(s.id).clubId).id)).size).toBe(31);
      expect(cup.groups.every((g) => g.ties.length === 6 && g.table.reduce((n, r) => n + r.w - r.l, 0) === 0)).toBe(true);
      expect(cup.rounds.map((r) => r.length)).toEqual([8, 4, 2, 1]);
      expect(cup.reached === 5).toBe(cup.champion === 0);
      const mine = cup.rounds.flat().filter((t) => t.a === 0 || t.b === 0).length;
      expect(mine).toBe(cup.reached === 5 ? 4 : cup.reached);
    }
  });
});

describe("Par of the draw", () => {
  it("never claims less than the drafted XI, and only uses players who were offered", () => {
    for (const seed of ["p1", "p2", "p3"]) {
      const d = finish(seed, (s) => (s.round * 7) % 3);
      const par = parOfDraw(d);
      expect(par.best).toBeGreaterThanOrEqual(par.yours);
      expect(par.share).toBeGreaterThan(0);
      expect(par.share).toBeLessThanOrEqual(100);
      const offered = new Set(d.shown!.flatMap((o) => o.options));
      expect(par.lineup.every((p) => offered.has(p.id))).toBe(true);
      expect(bestXI(par.lineup, formationOf(d)).length).toBe(11);
    }
  });
});

describe("Dynasty", () => {
  const reign = (seed: string): Dynasty => {
    let d = found(seed, founders(seed)[0]!);
    for (;;) {
      while (d.window < SIGNINGS) {
        const gains = windowOffer(d).options.map((id) => bestMove(d, id).gain);
        const top = gains.indexOf(Math.max(...gains));
        d = decide(d, gains[top]! > 0 ? top : null);
      }
      d = playDecade(d);
      if (d.over) return d;
      d = nextDecade(d);
    }
  };

  it("plays out the same way twice, ends on two misses or six decades, and never fields a man twice", () => {
    for (const seed of ["d1", "d2", "d3", "d4", "d5", "d6"]) {
      const d = reign(seed);
      expect(reign(seed)).toEqual(d);
      const misses = d.seasons.filter((s) => !s.met).length;
      expect(d.over).toBe(misses >= 2 ? "sacked" : "complete");
      if (d.over === "complete") expect(d.seasons.length).toBe(DECADES.length);
      expect(new Set(d.xi.map((m) => personIdOf(m.id))).size).toBe(11);
    }
  });

  it("age only takes away, and offers come from the right decade", () => {
    const d = nextDecade(playDecade(found("age", founders("age")[1]!)));
    for (const m of d.xi) expect(memberPlayer(m).overall).toBeLessThan(getPlayerEra(m.id).overall);
    const offer = windowOffer(d);
    expect(getClubEra(offer.eraId).bucket).toBe("1980s");
    expect(offer.options.length).toBe(4);
    expect(decide(d, null).xi).toEqual(d.xi);
  });
});

describe("texts and storage", () => {
  it("every text exists in three languages with the same parameters", () => {
    for (const [key, texts] of Object.entries(GAME_MESSAGES)) {
      const names = texts.map((s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join());
      expect(new Set(names).size, key).toBe(1);
      for (const s of texts) expect(s.trim().length, key).toBeGreaterThan(0);
    }
    for (const lang of LANGS) expect(gameText(lang, "thread.par", { n: 3 })).toContain("3");
  });

  it("survives damaged storage and counts streaks across a month end", () => {
    expect(parseStore("{oops")).toEqual(emptyStore());
    expect(parseStore('{"v":9}')).toEqual(emptyStore());
    const days = new Set(["2026-12-30", "2026-12-31", "2027-01-01"]);
    expect(streak((d) => days.has(d), "2027-01-01")).toBe(3);
    expect(streak((d) => days.has(d), "2027-01-02")).toBe(3);
    expect(streak((d) => days.has(d), "2027-01-03")).toBe(0);
  });
});
