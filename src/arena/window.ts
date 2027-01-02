/**
 * THE JANUARY WINDOW: your last season stops at the halfway point and the market opens. Up to three changes, then
 * the second half is played again on the same fixtures with the same luck.
 */
import type { PlayerEra, SeasonResult } from "@/types";
import { ENGINE_VERSION, assessSlot, decodeChallenge, expectedSeason, formationOf, getFormation, lineupPlayers, rateLineup, rngFor, simulateSeason, type VerifiedChallenge } from "@/engine";
import { getPlayerEra } from "@/data";
import { allSides } from "./facts";

export const MOVES = 3;
export const HALF = 19;
export interface WindowRun {
  token: string;
  seed: string;
  engine: string;
  formation: ReturnType<typeof formationOf>;
  lineup: string[];
  season: SeasonResult;
}
export interface Signing {
  key: string;
  name: string;
  side: string;
  rating: number;
  slot: number;
  out: string;
  /** Expected points over a whole season, with him minus without. */
  gain: number;
}

const draftOf = (c: VerifiedChallenge) => c.creatorState;
/** The newest season on this device that was a league, in today's engine. */
export function lastRun(tokens: readonly string[]): WindowRun | null {
  for (const token of tokens.slice(0, 12)) {
    const d = decodeChallenge(token);
    if (!d.ok || d.challenge.creatorResult.format !== "league" || d.challenge.payload.e !== ENGINE_VERSION) continue;
    const s = draftOf(d.challenge);
    return { token, seed: s.config.seed, engine: s.config.engineVersion, formation: formationOf(s), lineup: lineupPlayers(s).flatMap((p) => (p ? [p.id] : [])), season: d.challenge.creatorResult };
  }
  return null;
}

const rate = (r: WindowRun, lineup: readonly string[]) => rateLineup(lineup.map(getPlayerEra), getFormation(r.formation), r.engine);
const expected = (r: WindowRun, lineup: readonly string[]) => expectedSeason(rate(r, lineup), r.seed, r.engine).expected;

/** Eight players on the market: real improvements for some shirts, sideways moves for others. */
export function market(r: WindowRun, lineup: readonly string[]): Signing[] {
  const rng = rngFor(r.seed, "window");
  const slots = getFormation(r.formation).slots;
  const mine = lineup.map(getPlayerEra);
  const people = new Set([...r.lineup, ...lineup].map((k) => getPlayerEra(k).playerId));
  const pool = allSides().flatMap((s) => s.squad.filter((v) => v.rating >= 84 && v.rating <= 95));
  const offered: PlayerEra[] = [];
  const wanted = rng.shuffle(slots.map((_, i) => i)).slice(0, 8);
  for (const i of wanted) {
    const at = pool.filter((v) => v.pos[0] === slots[i]!.position);
    for (let guard = 0; guard < 30; guard++) {
      const p = getPlayerEra(rng.pick(at.length ? at : pool).key);
      if (people.has(p.playerId)) continue;
      people.add(p.playerId);
      offered.push(p);
      break;
    }
  }
  const base = expected(r, lineup);
  return offered
    .filter((p) => !lineup.includes(p.id))
    .map((p): Signing => {
      let best = { slot: -1, gain: -Infinity };
      slots.forEach((slot, i) => {
        if (assessSlot(p, slot.position).rating < p.overall - 4) return;
        const gain = expected(r, lineup.map((k, n) => (n === i ? p.id : k))) - base;
        if (gain > best.gain) best = { slot: i, gain };
      });
      const slot = Math.max(0, best.slot);
      return { key: p.id, name: p.shortName, side: p.clubEraId, rating: p.overall, slot, out: mine[slot]!.shortName, gain: best.gain };
    })
    .filter((s) => Number.isFinite(s.gain))
    .sort((a, b) => b.gain - a.gain);
}

export interface WindowResult {
  first: number;
  before: number;
  after: number;
  record: [number, number, number];
  turned: { opponentId: string; opponent: string; was: string; now: string; up: boolean }[];
}
const pointsOf = (m: SeasonResult["matchResults"]) => m.reduce((a, x) => a + (x.outcome === "W" ? 3 : x.outcome === "D" ? 1 : 0), 0);
export function secondHalf(r: WindowRun, lineup: readonly string[]): WindowResult {
  const again = simulateSeason({ ratings: rate(r, lineup), seed: r.seed, engineVersion: r.engine });
  const a = r.season.matchResults.slice(0, HALF);
  const was = r.season.matchResults.slice(HALF);
  const now = again.matchResults.slice(HALF);
  const all = [...a, ...now];
  const count = (o: string) => all.filter((m) => m.outcome === o).length;
  return {
    first: pointsOf(a),
    before: r.season.points,
    after: pointsOf(all),
    record: [count("W"), count("D"), count("L")],
    turned: now.flatMap((m, i) => {
      const o = was[i]!;
      const v = (x: typeof m) => (x.outcome === "W" ? 3 : x.outcome === "D" ? 1 : 0);
      return v(m) === v(o) ? [] : [{ opponentId: m.opponentId, opponent: m.opponent, was: `${o.goalsFor}–${o.goalsAgainst}`, now: `${m.goalsFor}–${m.goalsAgainst}`, up: v(m) > v(o) }];
    }),
  };
}
