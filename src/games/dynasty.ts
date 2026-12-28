/**
 * DYNASTY — one club, six decades. Found it with a great side of the 1950s–70s, then rebuild it in
 * every transfer window: the squad ages, the target rises, and two missed targets end the reign.
 */
import type { EraBucket, FormationId, PlayerEra } from "@/types";
import { ATTRIBUTE_KEYS } from "@/types";
import { erasForEngine, getClubEra, getPlayerEra } from "@/data";
import { ALL_FORMATION_IDS, ENGINE_VERSION, ERA_BUCKETS, eraStrength, getFormation, optimalArrangement, rateLineup, rngFor, simulateSeason, teamIndices } from "@/engine";
import { eraSide } from "./match";
import { personIdOf } from "./world";

export const DECADES: readonly EraBucket[] = ERA_BUCKETS;
export const SIGNINGS = 5;
/** Points to reach, decade by decade. */
export const TARGETS = [70, 71, 74, 76, 78, 81] as const;
/** What a decade costs: strong players hold on once, then fall away. */
const AGEING = [0, 5, 13, 24, 36, 48] as const;

export interface Member {
  id: string;
  /** Decades spent at the club. */
  age: number;
}

export interface Season {
  points: number;
  target: number;
  met: boolean;
  w: number;
  d: number;
  l: number;
}

export interface Dynasty {
  seed: string;
  /** Team era the club was founded on. */
  founder: string | null;
  formation: FormationId;
  /** In slot order. */
  xi: Member[];
  decade: number;
  /** Signings already decided in this window (0…SIGNINGS). */
  window: number;
  seasons: Season[];
  /** Everyone who ever played, for the honours board. */
  signed: string[];
  over: "sacked" | "complete" | null;
}

export const memberPlayer = (m: Member): PlayerEra => {
  const p = getPlayerEra(m.id);
  const cost = AGEING[m.age] ?? 48;
  if (!cost) return p;
  const old: PlayerEra = { ...p, overall: Math.max(40, p.overall - cost) };
  for (const k of ATTRIBUTE_KEYS) old[k] = Math.max(20, p[k] - cost);
  return old;
};

export const dynastyRatings = (d: Dynasty) => rateLineup(d.xi.map(memberPlayer), getFormation(d.formation), ENGINE_VERSION);

/** Three founding sides to choose from. */
export function founders(seed: string): string[] {
  const rng = rngFor(seed, "founders");
  const pool = erasForEngine(ENGINE_VERSION).filter((e) => e.kind === "club" && e.bucket === "pre1980" && eraStrength(e) >= 84);
  const out: string[] = [];
  const clubs = new Set<string>();
  while (out.length < 3) {
    const e = rng.pick(pool);
    if (clubs.has(e.clubId)) continue;
    clubs.add(e.clubId);
    out.push(e.id);
  }
  return out;
}

export function found(seed: string, eraId: string): Dynasty {
  const side = eraSide(eraId);
  return {
    seed,
    founder: eraId,
    formation: side.formation,
    xi: side.lineup.map((p) => ({ id: p.id, age: 0 })),
    decade: 0,
    window: SIGNINGS,
    seasons: [],
    signed: side.lineup.map((p) => p.id),
    over: null,
  };
}

/** The four players on offer: one side of the decade, four different jobs. */
export function windowOffer(d: Dynasty): { eraId: string; options: string[] } {
  const bucket = DECADES[d.decade]!;
  const rng = rngFor(d.seed, "window", d.decade);
  const pool = erasForEngine(ENGINE_VERSION).filter((e) => e.kind === "club" && e.bucket === bucket);
  const order = pool
    .map((e) => ({ e, key: -Math.log(1 - rng.next()) / Math.exp(0.22 * (eraStrength(e) - 84)) }))
    .sort((a, b) => a.key - b.key)
    .map((x) => x.e);
  const era = order[d.window]!;
  const here = new Set(d.xi.map((m) => personIdOf(m.id)));
  const pick = rngFor(d.seed, "offer", d.decade, d.window);
  const squad = era.playerEraIds.map(getPlayerEra).filter((p) => !here.has(personIdOf(p.id)));
  const lines: Record<string, PlayerEra[]> = { GK: [], DEF: [], MID: [], ATT: [] };
  for (const p of squad) {
    const x = p.positions[0]!;
    lines[x === "GK" ? "GK" : /B$/.test(x) ? "DEF" : /M$/.test(x) ? "MID" : "ATT"]!.push(p);
  }
  const options: PlayerEra[] = [];
  const take = (list: PlayerEra[]) => {
    const rest = list.filter((p) => !options.includes(p));
    if (rest.length) options.push(rest[pick.weightedIndex(rest.map((p) => Math.pow(Math.max(1, p.overall - 74), 1.6)))]!);
  };
  // Keepers come up in the first and last windows, so the goal is never a lost cause.
  if (d.window === 0 || d.window === SIGNINGS - 1) take(lines.GK!);
  take(lines.ATT!);
  take(lines.MID!);
  take(lines.DEF!);
  while (options.length < Math.min(4, squad.length)) take(squad);
  return { eraId: era.id, options: options.slice(0, 4).sort((a, b) => b.overall - a.overall || a.id.localeCompare(b.id)).map((p) => p.id) };
}

export interface Move {
  /** Who leaves. */
  out: Member;
  xi: Member[];
  /** Change of team strength (attack + defence index). */
  gain: number;
}

const worth = (xi: Member[], formation: FormationId) => {
  const { attack, defence } = teamIndices(rateLineup(xi.map(memberPlayer), getFormation(formation), ENGINE_VERSION));
  return attack + defence;
};

function seat(xi: Member[], formation: FormationId): Member[] {
  const players = xi.map(memberPlayer);
  const byId = new Map(xi.map((m) => [m.id, m]));
  return optimalArrangement(players, getFormation(formation)).map((p) => byId.get(p.id)!);
}

/** The best way to fit one signing in: every possible departure is tried. */
export function bestMove(d: Dynasty, playerEraId: string): Move {
  const before = worth(d.xi, d.formation);
  let best: Move | null = null;
  for (let i = 0; i < d.xi.length; i++) {
    const xi = seat(d.xi.map((m, k) => (k === i ? { id: playerEraId, age: 0 } : m)), d.formation);
    const gain = worth(xi, d.formation) - before;
    if (!best || gain > best.gain) best = { out: d.xi[i]!, xi, gain };
  }
  return best!;
}

/** Sign (option index) or pass (null). */
export function decide(d: Dynasty, option: number | null): Dynasty {
  if (d.over || d.window >= SIGNINGS) return d;
  if (option === null) return { ...d, window: d.window + 1 };
  const id = windowOffer(d).options[option]!;
  return { ...d, xi: bestMove(d, id).xi, window: d.window + 1, signed: [...d.signed, id] };
}

export function playDecade(d: Dynasty): Dynasty {
  if (d.over || d.window < SIGNINGS || d.seasons.length > d.decade) return d;
  const r = simulateSeason({ ratings: dynastyRatings(d), seed: `${d.seed}-${d.decade}`, engineVersion: ENGINE_VERSION });
  const target = TARGETS[d.decade]!;
  const seasons = [...d.seasons, { points: r.points, target, met: r.points >= target, w: r.wins, d: r.draws, l: r.losses }];
  const misses = seasons.filter((s) => !s.met).length;
  return { ...d, seasons, over: misses >= 2 ? "sacked" : seasons.length === DECADES.length ? "complete" : null };
}

/** Ten years later: everyone is older, the formation is reconsidered, the window opens. */
export function nextDecade(d: Dynasty): Dynasty {
  if (d.over || d.seasons.length <= d.decade) return d;
  const aged = d.xi.map((m) => ({ id: m.id, age: m.age + 1 }));
  return { ...d, xi: seat(aged, d.formation), decade: d.decade + 1, window: 0 };
}

/** Change shape at any time during the window. */
export const reshape = (d: Dynasty, formation: FormationId): Dynasty => ({ ...d, formation, xi: seat(d.xi, formation) });
export function bestShape(d: Dynasty): FormationId {
  return ALL_FORMATION_IDS.reduce((a, b) => (worth(seat(d.xi, b), b) > worth(seat(d.xi, a), a) ? b : a), d.formation);
}

export const dynastyTotal = (d: Dynasty) => d.seasons.reduce((a, s) => a + s.points, 0);
export const founderTeam = (d: Dynasty) => (d.founder ? getClubEra(d.founder).clubId : null);
