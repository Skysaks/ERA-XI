/** The Arena games: every rule that must hold whatever the draw. */
import { beforeAll, describe, expect, it } from "vitest";
import { allFacts, allSides, continentOf, factOf, SPORT, versionOf } from "@/arena/facts";
import { fits, GRID_TRIES, makeGrid, originality, threeInRow } from "@/arena/grid";
import { named, sheetSide, spellings } from "@/arena/sheet";
import { makeQuiz, QUIZ_LENGTH, quizPoints } from "@/arena/quiz";
import { BUDGET, bid, maxBid, newAuction, pass, served, STYLES, table } from "@/arena/auction";
import { ageOf, birthYears, choose, dailyStart, legacy, lifeValid, nationsFor, play, sidesIn, startLife } from "@/arena/life";
import { addRun, cleanName, decodeLeague, encodeLeague, join, merge, newLeague, nextRound, standings } from "@/arena/league";
import { search, understand } from "@/arena/scout";
import { ARENA_KEYS, arenaText, ordinal, type ArenaKey } from "@/arena/i18n";
import { emptyArena, parseArena } from "@/arena/store";
import { lastRun, market, secondHalf, HALF } from "@/arena/window";
import { leadersFor, newLive, setupOf } from "@/arena/live";
import { leagueConfig } from "@/arena/leagueGame";
import { ENGINE_VERSION, buildChallengePayload, createDraft, encodeChallenge, pickOption, runSeason } from "@/engine";
import { loadNationality } from "@/data";
import { loadEraContext } from "@/knowledge/eraContext";
import { chances, eraSide } from "@/games/match";

beforeAll(async () => {
  await Promise.all([loadNationality(), loadEraContext()]);
});

const finish = (config: Parameters<typeof createDraft>[0], shift: number) => {
  let s = createDraft(config);
  for (let i = 0; i < 11; i++) s = pickOption(s, (i + shift) % 3).state;
  return encodeChallenge(buildChallengePayload(s, runSeason(s)));
};
const draftFor = (id: string, round: number, shift: number) => finish(leagueConfig(id, round), shift);
const seasonToken = () => finish({ seed: "window1", formation: "433", mode: "classic", engineVersion: ENGINE_VERSION }, 0);
const forge = (packed: string) => packed.replace(/\d+$/, "114");
const PAIR = ["ajax-1970-r9", "barcelona-2008-r9"].map((id) => (allSides().some((s) => s.id === id) ? id : allSides().find((s) => s.team === id.split("-")[0])!.id)) as [string, string];
const liveOf = (id: string) => setupOf(eraSide(id), id);
const engineWin = (a: string, b: string) => chances(eraSide(a), eraSide(b)).win;
const slotOf = (slot: number) => slot;
const QUERIES: { ask: string; chips: string[]; lost?: string[]; first?: string }[] = [
  { ask: "défenseur central brésilien des années 90 noté plus de 86", chips: ["pos", "nat", "decade", "min"], first: "Aldair" },
  { ask: "delantero argentino que jugó con Maradona", chips: ["pos", "nat", "mate"] },
  { ask: "French midfielder from Juventus but never at Real Madrid", chips: ["pos", "nat", "team", "!team"], first: "Platini" },
  { ask: "joueurs hollandais de Milan", chips: ["nat", "team"], first: "Van Basten" },
  { ask: "gardien allemand trucmuche", chips: ["pos", "nat"], lost: ["trucmuche"] },
];

describe("borrowed methods", () => {
  it("come from coaches whose style is documented, one per way of playing", () => {
    for (const seed of ["a", "b", "c"]) {
      const l = leadersFor(seed);
      expect(l).toHaveLength(3);
      expect(new Set(l.map((x) => x.tactic)).size).toBe(3);
    }
  });
});

describe("grid", () => {
  it("never has a dead square, and its answers fit", () => {
    for (let i = 0; i < 60; i++) {
      const g = makeGrid(`t${i}`);
      expect(g.rows).toHaveLength(3);
      expect(g.cols).toHaveLength(3);
      g.cells.forEach((cell, k) => {
        expect(cell.length).toBeGreaterThanOrEqual(SPORT.grid.min);
        expect(factOf(cell[0]!)!.peak).toBeGreaterThanOrEqual(SPORT.grid.known);
        for (const id of cell) expect(fits(factOf(id)!, g.rows[Math.floor(k / 3)]!, g.cols[k % 3]!)).toBe(true);
      });
      // Nine different players are always enough, whatever the order: a square never depends on a single name.
      expect(new Set(g.cells.flat()).size).toBeGreaterThanOrEqual(GRID_TRIES);
    }
    expect(makeGrid("same")).toEqual(makeGrid("same"));
  });
  it("a team and a decade go together in the same shirt", () => {
    const p = allFacts().find((x) => x.teams.size > 1 && x.versions.length > 1 && x.to - x.from > 12)!;
    for (const v of p.versions) {
      const s = allSides().find((x) => x.id === v.side)!;
      expect(fits(p, { k: "team", v: s.team }, { k: "decade", v: Math.floor(s.from / 10) * 10 })).toBe(true);
    }
  });
  it("scores originality and finds three in a row", () => {
    expect(originality(["a", "b", "c"], "a")).toBe(0);
    expect(originality(["a", "b", "c"], "c")).toBe(100);
    expect(originality(["a"], "z")).toBe(0);
    expect(threeInRow([0, 0, 0, null, 1, 1, null, null, null])?.side).toBe(0);
    expect(threeInRow([1, 0, 0, null, 1, 0, null, null, 1])?.line).toEqual([0, 4, 8]);
    expect(threeInRow(Array(9).fill(null))).toBeNull();
  });
});

describe("team sheet", () => {
  it("accepts a surname, whatever its accents, once", () => {
    const s = sheetSide("x");
    expect(s.squad.length).toBeGreaterThanOrEqual(12);
    for (const v of s.squad) {
      const last = v.name.split(" ").at(-1)!;
      if (last.replace(/[^\p{L}]/gu, "").length < 3) continue;
      expect(named(last.toUpperCase(), s.squad, new Set()).map((x) => x.key)).toContain(v.key);
      expect(named(last, s.squad, new Set(s.squad.map((x) => x.key)))).toEqual([]);
    }
    expect(spellings({ name: "Marco van Basten", short: "Van Basten" })).toEqual(new Set(["marco van basten", "van basten", "basten"]));
  });
});

describe("warm-up", () => {
  it("writes ten questions whose answers the data confirms", () => {
    for (let i = 0; i < 25; i++) {
      const quiz = makeQuiz(`q${i}`);
      expect(quiz).toHaveLength(QUIZ_LENGTH);
      for (const q of quiz) {
        const right = q.options[q.answer]!;
        expect(new Set(q.options).size).toBe(q.options.length);
        const inSide = (id: string, side: string) => allSides().find((s) => s.id === side)!.squad.some((v) => v.person === id);
        if (q.kind === "intruder") q.options.forEach((o, k) => expect(inSide(o, q.side)).toBe(k !== q.answer));
        if (q.kind === "nat") expect(factOf(q.who)!.nat).toBe(right);
        if (q.kind === "higher") expect(factOf(right)!.peak).toBeGreaterThan(factOf(q.options[1 - q.answer]!)!.peak);
        if (q.kind === "first") expect(factOf(right)!.from).toBeLessThan(factOf(q.options[1 - q.answer]!)!.from);
        if (q.kind === "side") q.options.forEach((o, k) => expect(q.who.every((w) => inSide(w, o))).toBe(k === q.answer));
        if (q.kind === "mate") q.options.forEach((o, k) => expect(factOf(q.who)!.versions.some((v) => inSide(o, v.side))).toBe(k === q.answer));
      }
    }
    expect(quizPoints(true, 12)).toBe(150);
    expect(quizPoints(true, -1)).toBe(100);
    expect(quizPoints(false, 12)).toBe(0);
  });
});

describe("auction", () => {
  it("fills every shirt of the four managers without going into debt", () => {
    for (let n = 0; n < 40; n++) {
      let a = newAuction(`a${n}`);
      for (let guard = 0; !a.done; guard++) {
        expect(guard).toBeLessThan(2000);
        expect(served(a, 0)).toBe(false);
        expect(a.leader).not.toBe(0);
        const d = [1, 5, 15][guard % 3]!;
        const next = a.price + d <= maxBid(a, 0) && guard % 4 ? bid(a, a.price + d) : pass(a);
        expect(next).not.toBe(a);
        a = next;
      }
      for (const m of STYLES.keys()) {
        expect(a.budget[m]).toBeGreaterThanOrEqual(0);
        expect(a.squads[m]!.every(Boolean)).toBe(true);
        expect(BUDGET - a.budget[m]!).toBe(a.paid[m]!.reduce<number>((x, y) => x + y!, 0));
      }
      const people = a.squads.flat().map((v) => v!.person);
      expect(new Set(people).size).toBe(people.length);
    }
  });
  it("refuses a bid beyond what the other shirts need, and keeps a fair table", () => {
    const a = newAuction("b");
    expect(bid(a, maxBid(a, 0) + 1)).toBe(a);
    expect(bid(a, a.price)).toBe(a);
    const t = table([{ home: 0, away: 1, score: [2, 1] }, { home: 2, away: 3, score: [0, 0] }]);
    expect(t[0]).toMatchObject({ m: 0, pts: SPORT.winPoints, f: 2, a: 1 });
    expect(t.reduce((s, r) => s + r.pts, 0)).toBe(SPORT.winPoints + 2 * SPORT.drawPoints);
  });
});

describe("another life", () => {
  const live = (seed: string, pick: number) => {
    const d = dailyStart(seed);
    let l = startLife(seed, { ...d, name: "Test" });
    while (l.stage !== "over") l = l.stage === "offers" ? play(l, l.offers[pick % l.offers.length]!) : choose(l, (pick % 2) as 0 | 1);
    return l;
  };
  it("only signs for sides that existed that year, and adds up", () => {
    for (let n = 0; n < 60; n++) {
      const l = live(`l${n}`, n);
      expect(l.seasons.length).toBeGreaterThan(10);
      for (const s of l.seasons) {
        if (s.side) expect(sidesIn(s.year).map((x) => x.id)).toContain(s.side);
        expect(s.rating).toBeGreaterThanOrEqual(60);
        expect(s.rating).toBeLessThanOrEqual(99);
        expect(s.age).toBe(s.year - l.born);
        if (s.caps) expect(sidesIn(s.year).some((x) => x.nation && x.country === l.nat)).toBe(true);
        if (s.continental) expect(SPORT.continental(s.year, continentOf(allSides().find((x) => x.id === s.side)!.country))).toBe(true);
        if (s.worldCup) expect(SPORT.worldCups(s.year)).toBe(true);
      }
      const g = legacy(l);
      expect(g.apps).toBe(l.seasons.reduce((a, s) => a + s.apps, 0));
      expect(g.peak).toBe(Math.max(...l.seasons.map((s) => s.rating)));
      expect(lifeValid(JSON.parse(JSON.stringify(l)))).toBe(true);
    }
  });
  it("gives everyone the same life of the day, inside the years the data covers", () => {
    expect(live("day-2027-01-02", 1)).toEqual(live("day-2027-01-02", 1));
    const [a, b] = birthYears();
    expect(a).toBeLessThan(b);
    for (const y of [a, b]) expect(nationsFor(y).length).toBeGreaterThan(0);
    const l = startLife("x", { name: "T", pos: SPORT.slots[1]!.pos, nat: nationsFor(a)[0]!, born: a });
    expect(ageOf(l)).toBe(17);
    expect(lifeValid({ ...l, side: "atlantis-1900" })).toBe(false);
  });
});

describe("league between friends", () => {
  const ID = "abcd2345";
  it("carries verified results, refuses invented ones, and merges the same way round", () => {
    const [one, two] = [draftFor(ID, 0, 0), draftFor(ID, 0, 1)];
    let a = addRun(newLeague("Les copains", 3, "Flo", ID), one);
    expect(nextRound(a)).toBe(1);
    // The first draft of a round is the one that counts.
    expect(addRun(a, two)).toBe(a);
    const received = decodeLeague(`Viens ! https://x.y/#l-${encodeLeague(a)}`)!;
    const b = addRun(join(received, "Karim")!, two);
    const back = decodeLeague(encodeLeague(b))!;
    expect(merge(a, back).members).toEqual(merge(back, a).members);
    a = { ...merge(a, back), me: "Flo" };
    const rows = standings(a);
    expect(rows.map((r) => r.name).sort()).toEqual(["Flo", "Karim"]);
    expect(rows[0]!.rounds[0]!).toBeGreaterThanOrEqual(rows[1]!.rounds[0]!);
    expect(rows[0]!.total).toBe(10);
    // A score typed by hand does not survive the trip.
    const forged = { ...a, members: { ...a.members, Karim: [forge(a.members.Karim![0]!), "", ""] } };
    expect(standings(decodeLeague(encodeLeague(forged))!).find((r) => r.name === "Karim")!.rounds[0]).toBeNull();
    // A draft from another round or another league does not enter either.
    expect(addRun(newLeague("X", 3, "Flo", "zzzz9999"), one).members.Flo).toEqual(["", "", ""]);
  });
  it("cleans names and refuses broken links", () => {
    expect(cleanName("  <b>Flo</b>  ")).toBe("bFlob");
    expect(decodeLeague("#l-not-a-league-at-all-really")).toBeNull();
    expect(decodeLeague("")).toBeNull();
  });
});

describe("scout", () => {
  it("only returns players who fit everything it says it understood", () => {
    for (const q of QUERIES) {
      const u = understand(q.ask);
      expect(u.chips.map((c) => `${c.not ? "!" : ""}${c.k}`).sort()).toEqual([...q.chips].sort());
      expect(u.lost).toEqual(q.lost ?? []);
      const { found, total } = search(u);
      expect(total).toBeGreaterThan(0);
      for (const f of found)
        for (const c of u.chips) {
          const s = allSides().find((x) => x.id === f.version.side)!;
          if (c.k === "min") expect(f.version.rating).toBeGreaterThanOrEqual(c.v);
          if (c.k === "nat") expect(f.person.nat === c.v).toBe(!c.not);
          if (c.k === "team") expect(f.person.teams.has(c.v)).toBe(!c.not);
          if (c.k === "pos") expect(f.version.pos.some((p) => c.v.includes(p))).toBe(true);
          if (c.k === "decade") expect(s.from <= c.v + 9 && s.to >= c.v).toBe(true);
        }
      if (q.first) expect(found[0]!.person.name).toBe(q.first);
    }
  });
  it("understands its own examples in the three languages", () => {
    for (const lang of ["en", "fr", "es"])
      for (const i of [0, 1, 2, 3]) {
        const ask = arenaText(lang, `scout.ex${i}` as ArenaKey);
        const u = understand(ask);
        expect({ ask, lost: u.lost }).toEqual({ ask, lost: [] });
        expect({ ask, some: search(u).total > 0 }).toEqual({ ask, some: true });
      }
  });
});

describe("window", () => {
  it("replays the second half only, with the same fixtures", () => {
    const run = lastRun([seasonToken()])!;
    const same = secondHalf(run, run.lineup);
    expect(same.after).toBe(run.season.points);
    expect(same.turned).toEqual([]);
    const offers = market(run, run.lineup);
    expect(offers.length).toBeGreaterThan(3);
    expect(offers.every((o) => !run.lineup.includes(o.key) && versionOf(o.key))).toBe(true);
    const better = secondHalf(run, run.lineup.map((k, i) => (i === offers[0]!.slot ? offers[0]!.key : k)));
    expect(better.first).toBe(same.first);
    expect(better.record.reduce((a, b) => a + b, 0)).toBe(HALF * 2);
  });
});

describe("texts and storage", () => {
  it("has every message in three languages, with the same blanks", () => {
    for (const k of ARENA_KEYS) {
      const [en, fr, es] = ["en", "fr", "es"].map((l) => arenaText(l, k as ArenaKey, new Proxy({}, { get: (_, p) => `<${String(p)}>` })));
      const blanks = (s: string) => [...s.matchAll(/<(\w+)>/g)].map((m) => m[1]).sort();
      expect(en && fr && es, k).toBeTruthy();
      expect(blanks(fr!), k).toEqual(blanks(en!));
      expect(blanks(es!), k).toEqual(blanks(en!));
    }
    expect([1, 2, 3, 4, 11, 21].map((n) => ordinal("en", n))).toEqual(["1st", "2nd", "3rd", "4th", "11th", "21st"]);
    expect([1, 2].map((n) => ordinal("fr", n))).toEqual(["1er", "2e"]);
  });
  it("starts clean from a broken save", () => {
    expect(parseArena(null)).toEqual(emptyArena());
    expect(parseArena("nope")).toEqual(emptyArena());
    expect(parseArena({ v: 1, life: { current: { v: 1, seasons: [{ side: "ghost" }], offers: [] } } }).life.current).toBeNull();
  });
});

describe("live match", () => {
  it("is the same match for the same orders, and its score is the sum of its events", () => {
    const [a, b] = PAIR;
    const run = (tactic: string) => {
      const m = newLive(liveOf(a), liveOf(b), "seed");
      while (!m.done()) {
        if (m.decision) m.decide(m.decision.options[0]!);
        else m.tick(tactic);
      }
      return m;
    };
    const one = run("balance");
    expect(run("balance").events).toEqual(one.events);
    for (const s of [0, 1] as const) expect(one.events.filter((e) => e.side === s).reduce((n, e) => n + e.points, 0)).toBe(one.score[s]);
    expect(one.minute).toBe(SPORT.minutes);
    expect(one.momentum).toHaveLength(SPORT.minutes);
  });
  it("gives the match engine's chances when nobody touches anything", () => {
    const [a, b] = PAIR;
    const N = 700;
    let won = 0;
    for (let n = 0; n < N; n++) {
      const m = newLive(liveOf(a), liveOf(b), `n${n}`);
      while (!m.done()) {
        if (m.decision) m.decide(m.decision.options[n % m.decision.options.length]!);
        else m.tick("balance");
      }
      if (m.score[0] > m.score[1]) won++;
    }
    expect(Math.abs(won / N - engineWin(a, b))).toBeLessThan(0.07);
  });
  it("lets a substitute in once, and no more than allowed", () => {
    const m = newLive(liveOf(PAIR[0]), liveOf(PAIR[1]), "subs");
    for (let i = 0; i < 20 && !m.decision; i++) m.tick("press");
    const allowed = Math.min(m.subsLeft, m.bench().length);
    const left = m.subsLeft - allowed;
    for (let i = 0; i < allowed + 2; i++) {
      const move = m.bench()[0];
      if (!move) break;
      m.substitute(move);
      if (i < allowed) {
        expect(m.teams()[0].players[slotOf(move.slot)]!.key).toBe(move.on);
        expect(m.bench().some((x) => x.on === move.on)).toBe(false);
      }
    }
    expect(m.subsLeft).toBe(left);
    expect(m.events.filter((e) => e.say === "sub" && e.side === 0)).toHaveLength(allowed);
  });
});
