/** THE AUCTION ROOM: four managers, one budget each, one player per shirt. Pure state, no clock. */
import { allSides, rng, SPORT } from "./facts";
import type { Random, Version } from "./types";

export const BUDGET = 200;
export const MANAGERS = 4;
/** Three rivals with a way of spending each. 0 is always you. */
export const STYLES = ["you", "star", "steady", "thrifty"] as const;
export type Style = (typeof STYLES)[number];
/** How far each style bends its price, and how much it chases the very best. */
const TASTE: Record<Style, { push: number; stars: number }> = { you: { push: 1, stars: 1 }, star: { push: 1.05, stars: 1.7 }, steady: { push: 1.0, stars: 1.0 }, thrifty: { push: 0.86, stars: 0.7 } };

export interface Auction {
  seed: string;
  /** Order in which the shirts are sold (indexes into SPORT.slots). */
  order: number[];
  round: number;
  /** The four players of this round, best first; `lot` is the one being sold. */
  lots: Version[];
  lot: number;
  budget: number[];
  /** squads[manager][slot] */
  squads: (Version | null)[][];
  paid: (number | null)[][];
  price: number;
  /** Who holds the current price; null before the first bid. */
  leader: number | null;
  /** What each rival will go up to on this lot. */
  limits: number[];
  log: { manager: number; version: string; price: number }[];
  done: boolean;
}

let byPos: Map<string, Version[]> | null = null;
function atPosition(pos: string): Version[] {
  if (!byPos) {
    byPos = new Map();
    const best = new Map<string, Version>();
    for (const s of allSides())
      for (const v of s.squad) {
        const k = `${v.person}|${v.pos[0]}`;
        const old = best.get(k);
        if (!old || v.rating > old.rating) best.set(k, v);
      }
    for (const v of best.values()) byPos.set(v.pos[0]!, [...(byPos.get(v.pos[0]!) ?? []), v]);
    for (const list of byPos.values()) list.sort((a, b) => b.rating - a.rating || a.key.localeCompare(b.key));
  }
  return byPos.get(pos) ?? [];
}

const roundRng = (a: Pick<Auction, "seed" | "round">, tag: string) => rng(`${a.seed}:auction:${a.round}:${tag}`);

/** One outstanding player, two good ones and a modest one for each shirt. */
function lotsFor(a: Pick<Auction, "seed" | "round" | "order" | "squads">): Version[] {
  const r = roundRng(a, "lots");
  const used = new Set(a.squads.flat().flatMap((v) => (v ? [v.person] : [])));
  const all = atPosition(SPORT.slots[a.order[a.round]!]!.pos).filter((v) => !used.has(v.person));
  const band = (from: number, to: number) => all.slice(Math.floor(all.length * from), Math.max(Math.floor(all.length * from) + 4, Math.floor(all.length * to)));
  const out: Version[] = [];
  for (const [f, t] of [[0, 0.08], [0.08, 0.25], [0.15, 0.4], [0.45, 0.8]] as const) {
    const choices = band(f, t).filter((v) => !out.some((o) => o.person === v.person));
    out.push(r.pick(choices.length ? choices : all.filter((v) => !out.includes(v))));
  }
  return out.sort((x, y) => y.rating - x.rating || x.key.localeCompare(y.key));
}

const roundsLeft = (a: Pick<Auction, "round">) => SPORT.size - a.round;
/** One credit is kept aside for every shirt still to fill. */
export const maxBid = (a: Auction, m: number) => a.budget[m]! - (roundsLeft(a) - 1);
export const served = (a: Auction, m: number) => a.squads[m]![a.order[a.round]!] !== null;

function setLimits(a: Auction): number[] {
  const r = roundRng(a, `limits:${a.lot}`);
  const v = a.lots[a.lot]!;
  const rest = a.lots.slice(a.lot + 1);
  return STYLES.map((style, m) => {
    if (m === 0 || served(a, m)) return 0;
    const { push, stars } = TASTE[style];
    const share = a.budget[m]! / roundsLeft(a);
    // What he adds over the best player still to come this round.
    const gap = rest.length ? v.rating - rest[0]!.rating : 0;
    const quality = Math.max(0.15, (v.rating - 80) / 9);
    const value = share * push * (0.35 + 0.75 * Math.pow(quality, 1 + 0.5 * stars) + 0.05 * stars * gap) * (0.85 + 0.3 * r.next());
    return Math.max(1, Math.min(maxBid(a, m), Math.round(value)));
  });
}

function open(a: Auction): Auction {
  const next = { ...a, price: 0, leader: null as number | null };
  next.limits = setLimits(next);
  const waiting = STYLES.map((_, m) => m).filter((m) => !served(next, m));
  // The last one without a player takes what is left for a single credit.
  if (waiting.length === 1) return sell(next, waiting[0]!, 1);
  const bots = waiting.filter((m) => m !== 0);
  const r = roundRng(next, `open:${next.lot}`);
  const opener = r.pick(bots);
  next.price = Math.max(1, Math.round(next.limits[opener]! * (0.35 + 0.25 * r.next())));
  next.leader = opener;
  return served(next, 0) ? settle(next) : next;
}

/** The rivals finish the lot between themselves. */
function settle(a: Auction): Auction {
  const bots = [1, 2, 3].filter((m) => !served(a, m)).sort((x, y) => a.limits[y]! - a.limits[x]! || x - y);
  const top = bots[0]!;
  const second = bots[1] === undefined ? 0 : a.limits[bots[1]]!;
  return sell(a, top, Math.max(a.price, Math.min(a.limits[top]!, second + 1)));
}

function sell(a: Auction, m: number, price: number): Auction {
  const slot = a.order[a.round]!;
  const v = a.lots[a.lot]!;
  const put = <T,>(rows: T[][], x: T) => rows.map((row, i) => (i === m ? row.map((y, j) => (j === slot ? x : y)) : row));
  const next: Auction = {
    ...a,
    budget: a.budget.map((b, i) => (i === m ? b - price : b)),
    squads: put<Version | null>(a.squads, v),
    paid: put<number | null>(a.paid, price),
    log: [...a.log, { manager: m, version: v.key, price }],
  };
  if (a.lot + 1 < MANAGERS) return open({ ...next, lot: a.lot + 1 });
  if (a.round + 1 >= SPORT.size) return { ...next, done: true };
  const round = { ...next, round: a.round + 1, lot: 0 };
  return open({ ...round, lots: lotsFor(round) });
}

export function newAuction(seed: string): Auction {
  const r: Random = rng(`${seed}:auction:order`);
  const a: Auction = {
    seed,
    order: r.shuffle(SPORT.slots.map((_, i) => i)),
    round: 0,
    lots: [],
    lot: 0,
    budget: STYLES.map(() => BUDGET),
    squads: STYLES.map(() => SPORT.slots.map(() => null)),
    paid: STYLES.map(() => SPORT.slots.map(() => null)),
    price: 0,
    leader: null,
    limits: [],
    log: [],
    done: false,
  };
  return open({ ...a, lots: lotsFor(a) });
}

/** You bid; the keenest rival still in answers, or the player is yours. */
export function bid(a: Auction, amount: number): Auction {
  if (a.done || served(a, 0) || amount <= a.price || amount > maxBid(a, 0)) return a;
  const rivals = [1, 2, 3].filter((m) => !served(a, m) && a.limits[m]! > amount);
  if (!rivals.length) return sell({ ...a, price: amount, leader: 0 }, 0, amount);
  const r = roundRng(a, `answer:${a.lot}:${amount}`);
  const m = r.pick(rivals);
  return { ...a, price: Math.min(a.limits[m]!, amount + 1 + r.int(3)), leader: m };
}
export const pass = (a: Auction): Auction => (a.done || served(a, 0) ? a : settle(a));

/** Three matchdays, everyone meets everyone. */
export const MATCHDAYS: readonly (readonly [readonly [number, number], readonly [number, number]])[] = [
  [[0, 3], [1, 2]],
  [[2, 0], [3, 1]],
  [[0, 1], [2, 3]],
];
export interface TableRow {
  m: number;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  f: number;
  a: number;
  pts: number;
}
export function table(results: readonly { home: number; away: number; score: readonly [number, number] }[]): TableRow[] {
  const rows: TableRow[] = STYLES.map((_, m) => ({ m, played: 0, won: 0, drawn: 0, lost: 0, f: 0, a: 0, pts: 0 }));
  for (const { home, away, score } of results)
    for (const [m, f, c] of [[home, score[0], score[1]], [away, score[1], score[0]]] as const) {
      const row = rows[m]!;
      row.played++;
      row.f += f;
      row.a += c;
      if (f > c) row.won++;
      else if (f === c) row.drawn++;
      else row.lost++;
      row.pts += f > c ? SPORT.winPoints : f === c ? SPORT.drawPoints : 0;
    }
  return rows.sort((x, y) => y.pts - x.pts || y.f - y.a - (x.f - x.a) || y.f - x.f || x.m - y.m);
}
