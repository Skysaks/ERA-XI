/**
 * ANOTHER LIFE: you are born in a year of your choice and live a player's career among the real dressing rooms
 * of the dataset. The sides, their players and their years are the dataset's; results and honours are this life's own.
 */
import { allSides, continentOf, lineOfPos, rng, scoringRate, SEASON_GAMES, SPORT } from "./facts";
import type { Random, SideFact, Version } from "./types";

export const CARDS = ["coach", "night", "ankle", "kid", "sponsor", "press", "family", "armband", "kick", "video"] as const;
export type CardId = (typeof CARDS)[number];
/** What each choice does: talent (rating), body and name (fame). */
export const EFFECTS: Record<CardId, readonly [Effect, Effect]> = {
  coach: [{ talent: 0.9 }, { body: 9 }],
  night: [{ fame: 7, body: -6 }, { body: 6 }],
  ankle: [{ fame: 10, body: -12 }, { body: 7, fame: -3 }],
  kid: [{ fame: 6 }, { talent: 0.7 }],
  sponsor: [{ fame: 9, talent: -0.4 }, { talent: 0.6 }],
  press: [{ talent: 0.7 }, { fame: 6 }],
  family: [{ body: 10 }, { talent: 1.0, body: -5 }],
  armband: [{ fame: 9, body: -3 }, { talent: 0.5, body: 2 }],
  kick: [{ gamble: true }, { body: 2 }],
  video: [{ talent: 0.8, fame: -2 }, { body: 4, fame: 2 }],
};
export interface Effect {
  talent?: number;
  body?: number;
  fame?: number;
  /** One time in two it makes your name, otherwise it costs you. */
  gamble?: true;
}

export interface Offer {
  /** null = the club that trained you: no name, no dataset. */
  side: string | null;
  stay: boolean;
  /** The man who holds your shirt there. */
  rival: string | null;
  rivalRating: number;
}
export interface LifeSeason {
  year: number;
  age: number;
  side: string | null;
  rating: number;
  apps: number;
  scored: number;
  /** Finish in the league, 1 = champions. null at the club that trained you. */
  rank: number | null;
  continental: boolean;
  caps: number;
  worldCup: "won" | "played" | null;
  /** Rank in the world that year among everyone in the dataset. */
  world: number;
  injured: boolean;
}
export interface Life {
  v: 1;
  seed: string;
  name: string;
  pos: string;
  nat: string;
  born: number;
  year: number;
  potential: number;
  rating: number;
  body: number;
  fame: number;
  side: string | null;
  stage: "offers" | "report" | "over";
  offers: Offer[];
  card: CardId | null;
  seasons: LifeSeason[];
}
export interface LifeStart {
  name: string;
  pos: string;
  nat: string;
  born: number;
}
export const START_AGE = 17;
const LAST_AGE = 39;
const ACADEMY = { strength: 74, rival: 71 };

const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
const bell = (r: Random) => r.next() + r.next() + r.next() - 1.5; // sd 0.5
const round1 = (x: number) => Math.round(x * 10) / 10;
export const ageOf = (l: Life) => l.year - l.born;

const activeCache = new Map<number, SideFact[]>();
export function sidesIn(year: number): SideFact[] {
  let hit = activeCache.get(year);
  if (!hit) activeCache.set(year, (hit = allSides().filter((s) => s.from <= year && s.to >= year)));
  return hit;
}
/** The best player in your position: the man you have to beat. */
export function holder(side: SideFact, pos: string): Version | null {
  const own = side.squad.filter((v) => v.pos.includes(pos));
  const near = own.length ? own : side.squad.filter((v) => lineOfPos(v.pos[0]!) === lineOfPos(pos));
  return near.reduce<Version | null>((a, b) => (!a || b.rating > a.rating ? b : a), null);
}

/** First and last birth years with enough clubs in the dataset for a whole career. */
let window: [number, number] | null = null;
export function birthYears(): [number, number] {
  if (window) return window;
  const now = Math.max(...allSides().map((s) => s.to));
  let first = SPORT.firstYear;
  const open = (y: number) => {
    const nations = sidesIn(y).filter((s) => s.nation).length;
    return SPORT.livable(sidesIn(y).length - nations, nations);
  };
  while (first < now && !open(first)) first++;
  return (window = [first - START_AGE, now - START_AGE - 15]);
}
/** Countries with a national side in the dataset at some point of a career that starts then. */
export function nationsFor(born: number): string[] {
  const out = new Set<string>();
  for (let y = born + START_AGE; y < born + START_AGE + 16; y++) for (const s of sidesIn(y)) if (s.nation) out.add(s.country);
  return [...out].sort();
}

const offerAt = (s: SideFact, pos: string, stay: boolean): Offer => {
  const h = holder(s, pos);
  return { side: s.id, stay, rival: h?.key ?? null, rivalRating: h?.rating ?? 78 };
};

function offersFor(l: Life): Offer[] {
  const r = rng(`${l.seed}:life:${l.year}:offers`);
  const clubs = sidesIn(l.year).filter((s) => !s.nation);
  const teamNow = l.side ? allSides().find((s) => s.id === l.side)!.team : null;
  const out: Offer[] = [];
  const home = teamNow ? clubs.find((s) => s.team === teamNow) : undefined;
  if (home) out.push(offerAt(home, l.pos, true));
  else if (!l.side) out.push({ side: null, stay: true, rival: null, rivalRating: ACADEMY.rival });
  const standing = l.rating + l.fame * 0.03;
  const calls = r.shuffle(clubs.filter((s) => s.team !== teamNow && standing >= (holder(s, l.pos)?.rating ?? 78) - 8));
  const byStrength = [...calls].sort((a, b) => b.strength - a.strength || a.id.localeCompare(b.id));
  const starts = byStrength.filter((s) => l.rating >= (holder(s, l.pos)?.rating ?? 78) - 1);
  for (const s of [byStrength[r.int(Math.min(3, byStrength.length || 1))], starts[r.int(Math.min(3, starts.length || 1))], ...calls]) {
    if (out.length >= 4) break;
    if (s && !out.some((o) => o.side === s.id)) out.push(offerAt(s, l.pos, false));
  }
  if (!out.length) out.push({ side: null, stay: false, rival: null, rivalRating: ACADEMY.rival });
  return out;
}

export function startLife(seed: string, start: LifeStart): Life {
  const r = rng(`${seed}:life:birth`);
  const l: Life = {
    v: 1,
    seed,
    ...start,
    year: start.born + START_AGE,
    potential: round1(85 + 13 * Math.pow(r.next(), 0.85)),
    rating: round1(71 + 4 * r.next()),
    body: 92,
    fame: 0,
    side: null,
    stage: "offers",
    offers: [],
    card: null,
    seasons: [],
  };
  return { ...l, offers: offersFor(l) };
}
/** The life of the day: same birth, same calls, for everyone. */
export function dailyStart(seed: string): Omit<LifeStart, "name"> {
  const r = rng(`${seed}:life:day`);
  const [a, b] = birthYears();
  const born = a + r.int(b - a + 1);
  return { born, pos: r.pick([...new Set(SPORT.slots.map((s) => s.pos))]), nat: r.pick(nationsFor(born)) };
}

const placeAmong = (mine: number, others: number[], r: Random, spread: number) => {
  const me = mine + bell(r) * spread;
  return 1 + others.filter((s) => s + bell(r) * spread > me).length;
};

export function play(l: Life, offer: Offer): Life {
  const r = rng(`${l.seed}:life:${l.year}:${offer.side ?? "home"}`);
  const age = ageOf(l);
  const side = offer.side ? allSides().find((s) => s.id === offer.side)! : null;
  const injured = r.next() < clamp((105 - l.body) / 260, 0.02, 0.4);
  const merit = 1 / (1 + Math.exp(-(l.rating - offer.rivalRating + 1.5) / 2.6));
  const share = clamp((0.12 + 0.86 * merit) * (injured ? 0.45 : 1) * (0.93 + 0.14 * r.next()), 0.03, 1);
  const apps = Math.round(SEASON_GAMES * share);
  const scored = Math.round(apps * scoringRate(l.pos) * Math.exp((l.rating - 85) * 0.05) * (0.75 + 0.5 * r.next()));

  const strength = (side?.strength ?? ACADEMY.strength) + (share * (l.rating - offer.rivalRating)) / 6;
  let rank: number | null = null;
  let continental = false;
  if (side) {
    const clubs = sidesIn(l.year).filter((s) => !s.nation && s.team !== side.team);
    const league = clubs.filter((s) => s.country === side.country).map((s) => s.strength);
    // The rest of the division is not in the dataset: it is given sides of the same world.
    for (let i = league.length; i < 11; i++) league.push(Math.max(82.5 - i * 0.5, side.strength - 1.5 - i * 0.5));
    rank = placeAmong(strength, league, r, 4);
    const abroad = clubs.filter((s) => s.country !== side.country && continentOf(s.country) === continentOf(side.country)).map((s) => s.strength);
    for (let i = abroad.length; i < 11; i++) abroad.push(Math.max(85.5 - i * 0.4, side.strength - 0.5 - i * 0.35));
    continental = SPORT.continental(l.year, continentOf(side.country)) && placeAmong(strength, [...abroad, ...league.slice(0, 3)], r, 4.5) === 1;
  }

  const national = sidesIn(l.year).find((s) => s.nation && s.country === l.nat);
  const first = national ? holder(national, l.pos) : null;
  const picked = Boolean(national && first && l.rating + l.fame * 0.02 >= first.rating - 3 && !injured);
  const caps = picked ? 4 + r.int(7) : 0;
  let worldCup: LifeSeason["worldCup"] = null;
  if (picked && SPORT.worldCups(l.year)) {
    const rivals = sidesIn(l.year).filter((s) => s.nation && s.country !== l.nat).map((s) => s.strength);
    while (rivals.length < 7) rivals.push(84 - rivals.length * 0.4);
    worldCup = placeAmong(national!.strength + (l.rating - first!.rating) / 8, rivals, r, 4.5) === 1 ? "won" : "played";
  }
  const shown = Math.round(l.rating);
  const world = 1 + new Set(sidesIn(l.year).flatMap((s) => s.squad.filter((v) => v.rating > shown).map((v) => v.person))).size;

  // A year older: the young grow with minutes, the old hold on with their body.
  const pace = age <= 20 ? 0.24 : age <= 23 ? 0.2 : age <= 26 ? 0.14 : age <= 29 ? 0.07 : 0;
  const grow = Math.max(0, l.potential - l.rating) * pace * (0.5 + 0.7 * share) * (0.85 + 0.3 * r.next());
  const fade = age < 30 ? 0 : (age < 32 ? 0.5 : age < 34 ? 1.3 : 2.3) * clamp(1.6 - l.body / 75, 0.5, 1.6);
  const season: LifeSeason = { year: l.year, age, side: offer.side, rating: shown, apps, scored, rank, continental, caps, worldCup, world, injured };
  const fame = clamp(l.fame + share * 6 + (rank === 1 ? 6 : 0) + (continental ? 9 : 0) + (worldCup === "won" ? 20 : 0) + (world <= 10 ? 8 : 0) - 4, 0, 100);
  const seasons = [...l.seasons, season];
  const body = clamp(l.body - 2.5 - Math.max(0, age - 27) * 0.9 - (injured ? 9 : 0), 5, 100);
  const unused = CARDS.filter((c) => !seasons.slice(-CARDS.length + 1).some((_, i) => cardOf(l.seed, seasons[seasons.length - 1 - i]?.year ?? 0) === c));
  const card = age + 1 > LAST_AGE ? null : rng(`${l.seed}:life:${l.year}:card`).pick(unused.length ? unused : CARDS);
  return { ...l, side: offer.side, rating: round1(clamp(l.rating + grow - fade, 60, 99)), body, fame, seasons, stage: "report", card, offers: [] };
}
const cardOf = (seed: string, year: number): CardId => rng(`${seed}:life:${year}:card`).pick(CARDS);

/** The choice between two seasons, then the next calls. */
export function choose(l: Life, option: 0 | 1): Life {
  if (!l.card) return retire(l);
  const e = EFFECTS[l.card][option];
  const lucky = e.gamble ? rng(`${l.seed}:life:${l.year}:gamble`).next() < 0.5 : false;
  const fame = (e.fame ?? 0) + (e.gamble ? (lucky ? 14 : -8) : 0);
  const next: Life = {
    ...l,
    rating: round1(clamp(l.rating + (e.talent ?? 0), 60, Math.max(l.rating, l.potential + 1))),
    body: clamp(l.body + (e.body ?? 0), 5, 100),
    fame: clamp(l.fame + fame, 0, 100),
    year: l.year + 1,
    card: null,
    stage: "offers",
  };
  const now = Math.max(...allSides().map((s) => s.to));
  return ageOf(next) > LAST_AGE || next.year > now ? retire(l) : { ...next, offers: offersFor(next) };
}
export const retire = (l: Life): Life => ({ ...l, stage: "over", card: null, offers: [] });
export const canRetire = (l: Life) => l.seasons.length > 0 && ageOf(l) >= 30;

export interface Legacy {
  apps: number;
  scored: number;
  caps: number;
  leagues: number;
  continental: number;
  worldCups: number;
  /** Seasons as the best in the world. */
  best: number;
  peak: number;
  peakYear: number;
  clubs: string[];
  points: number;
  /** Players of the dataset in the same line with a higher best rating. */
  above: number;
  mates: string[];
}
export function legacy(l: Life): Legacy {
  const s = l.seasons;
  const sum = (f: (x: LifeSeason) => number) => s.reduce((a, x) => a + f(x), 0);
  const top = s.reduce((a, b) => (b.rating > a.rating ? b : a), s[0]!);
  const sides = new Map(allSides().map((x) => [x.id, x]));
  const clubs = [...new Set(s.flatMap((x) => (x.side ? [x.side] : [])))];
  const line = lineOfPos(l.pos);
  const better = new Set<string>();
  for (const side of sides.values()) for (const v of side.squad) if (v.rating > top.rating && lineOfPos(v.pos[0]!) === line) better.add(v.person);
  const mates = new Map<string, Version>();
  for (const id of clubs) for (const v of sides.get(id)!.squad) if ((mates.get(v.person)?.rating ?? 0) < v.rating) mates.set(v.person, v);
  const out = {
    apps: sum((x) => x.apps),
    scored: sum((x) => x.scored),
    caps: sum((x) => x.caps),
    leagues: sum((x) => (x.rank === 1 ? 1 : 0)),
    continental: sum((x) => (x.continental ? 1 : 0)),
    worldCups: sum((x) => (x.worldCup === "won" ? 1 : 0)),
    best: sum((x) => (x.world === 1 && x.apps >= SEASON_GAMES * 0.55 ? 1 : 0)),
  };
  const points = Math.round(top.rating * 2 + out.leagues * 12 + out.continental * 22 + out.worldCups * 45 + out.best * 30 + out.caps * 0.4 + out.apps * 0.12);
  return { ...out, peak: top.rating, peakYear: top.year, clubs, points, above: better.size, mates: [...mates.values()].sort((a, b) => b.rating - a.rating).slice(0, 5).map((v) => v.key) };
}

/** A saved life must still point at sides and players that exist. */
export function lifeValid(x: unknown): x is Life {
  const l = x as Life | null;
  if (!l || l.v !== 1 || !Array.isArray(l.seasons) || !Array.isArray(l.offers)) return false;
  const known = new Set(allSides().map((s) => s.id));
  return [l.side, ...l.seasons.map((s) => s.side), ...l.offers.map((o) => o.side)].every((id) => id === null || known.has(id));
}
