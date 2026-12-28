/** One match between two finished sides, with the story of its goals. Deterministic from the rng. */
import type { FormationId, PlayerEra, Position, TeamRatings } from "@/types";
import { getClubEra, getPlayerEra } from "@/data";
import { ALL_FORMATION_IDS, ENGINE_VERSION, assessSlot, getFormation, hungarian, poissonFromUniform, poissonOutcome, rateLineup, teamIndices, type MatchProbs, type Rng } from "@/engine";

export interface Side {
  /** Team-era id, or "me". */
  id: string;
  formation: FormationId;
  /** In slot order. */
  lineup: PlayerEra[];
  ratings: TeamRatings;
  attack: number;
  defence: number;
}

export interface Goal {
  side: 0 | 1;
  minute: number;
  scorer: string;
}

export interface Match {
  score: [number, number];
  extraTime: boolean;
  penalties: [number, number] | null;
  /** 0 or 1; null = a draw that stands. */
  winner: 0 | 1 | null;
  goals: Goal[];
}

export function sideFrom(id: string, lineup: PlayerEra[], formation: FormationId): Side {
  const ratings = rateLineup(lineup, getFormation(formation), ENGINE_VERSION);
  return { id, formation, lineup, ratings, ...teamIndices(ratings) };
}

/** The best XI of a squad in one formation (11 or more players; unused players sit on free dummy slots). */
export function bestXI(squad: readonly PlayerEra[], formation: FormationId): PlayerEra[] {
  const slots = getFormation(formation).slots;
  const n = Math.max(squad.length, slots.length);
  const cost: number[][] = [];
  for (let r = 0; r < n; r++) {
    const p = squad[r];
    cost.push(Array.from({ length: n }, (_, c) => (p && c < slots.length ? -assessSlot(p, slots[c]!.position).rating : 0)));
  }
  const seat = hungarian(cost);
  const out = new Array<PlayerEra>(slots.length);
  squad.forEach((p, r) => {
    const c = seat[r]!;
    if (c < slots.length) out[c] = p;
  });
  return out;
}

const sideCache = new Map<string, Side>();
/** A historical side at its best: strongest XI over every formation. */
export function eraSide(eraId: string): Side {
  const hit = sideCache.get(eraId);
  if (hit) return hit;
  const squad = getClubEra(eraId).playerEraIds.map(getPlayerEra);
  let best: Side | null = null;
  for (const f of ALL_FORMATION_IDS) {
    const s = sideFrom(eraId, bestXI(squad, f), f);
    if (!best || s.attack + s.defence > best.attack + best.defence) best = s;
  }
  sideCache.set(eraId, best!);
  return best!;
}

const lambda = (attack: number, defence: number) => Math.min(4.5, Math.max(0.15, 1.25 * Math.exp(0.072 * (attack - defence))));
export const lambdasOf = (a: Side, b: Side): [number, number] => [lambda(a.attack, b.defence), lambda(b.attack, a.defence)];
/** Chances over 90 minutes on neutral ground. */
export const chances = (a: Side, b: Side): MatchProbs => poissonOutcome(...lambdasOf(a, b));

const SCORES: Record<Position, number> = { GK: 0, CB: 0.5, LB: 0.4, RB: 0.4, LWB: 0.6, RWB: 0.6, DM: 0.6, CM: 1.2, AM: 2.4, LM: 1.6, RM: 1.6, LW: 3, RW: 3, ST: 4.6 };

function scorerOf(side: Side, rng: Rng): string {
  const slots = getFormation(side.formation).slots;
  const i = rng.weightedIndex(side.lineup.map((p, k) => SCORES[slots[k]!.position] * Math.pow(Math.max(1, p.finishing - 40) / 40, 2)));
  return side.lineup[i]!.shortName;
}

function shootout(a: Side, b: Side, rng: Rng): [number, number] {
  const pa = Math.min(0.88, Math.max(0.62, 0.74 + (a.attack - b.ratings.gk) / 250));
  const pb = Math.min(0.88, Math.max(0.62, 0.74 + (b.attack - a.ratings.gk) / 250));
  let x = 0;
  let y = 0;
  for (let k = 0; k < 5; k++) {
    // Stop as soon as the trailing side can no longer catch up, like the real thing.
    if (rng.next() < pa) x++;
    if (x > y + (5 - k) || y > x + (4 - k)) break;
    if (rng.next() < pb) y++;
    if (x > y + (4 - k) || y > x + (4 - k)) break;
  }
  for (let guard = 0; x === y && guard < 40; guard++) {
    if (rng.next() < pa) x++;
    if (rng.next() < pb) y++;
  }
  if (x === y) x++;
  return [x, y];
}

export function playMatch(a: Side, b: Side, rng: Rng, knockout: boolean): Match {
  const [la, lb] = lambdasOf(a, b);
  const goals: Goal[] = [];
  const add = (side: 0 | 1, n: number, from: number, span: number) => {
    for (let i = 0; i < n; i++) goals.push({ side, minute: from + rng.int(span), scorer: scorerOf(side ? b : a, rng) });
  };
  let x = poissonFromUniform(la, rng.next());
  let y = poissonFromUniform(lb, rng.next());
  add(0, x, 1, 90);
  add(1, y, 1, 90);
  let extraTime = false;
  let penalties: [number, number] | null = null;
  if (knockout && x === y) {
    extraTime = true;
    const ex = poissonFromUniform(la / 3.4, rng.next());
    const ey = poissonFromUniform(lb / 3.4, rng.next());
    add(0, ex, 91, 30);
    add(1, ey, 91, 30);
    x += ex;
    y += ey;
    if (x === y) penalties = shootout(a, b, rng);
  }
  goals.sort((p, q) => p.minute - q.minute);
  const winner = x !== y ? (x > y ? 0 : 1) : penalties ? (penalties[0] > penalties[1] ? 0 : 1) : null;
  return { score: [x, y], extraTime, penalties, winner, goals };
}
