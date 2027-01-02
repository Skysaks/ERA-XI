/**
 * THE LEAGUE: a championship between friends with no server and no account. The whole league travels in its link;
 * everyone adds his results and passes it on, and two copies always merge into the same one.
 * Each result is a complete draft, replayed on arrival: a made-up score does not enter.
 */
import { packRun, unpackRun, verifyRun } from "./leagueGame";

export const LEAGUE_ROUNDS = [3, 5, 8] as const;
export const MAX_MEMBERS = 12;
/** Points for a place on the round, like a Grand Prix. */
export const PLACE_POINTS = [10, 7, 5, 4, 3, 2, 1];

export interface League {
  /** Eight letters and digits; every round's draw comes from it. */
  id: string;
  name: string;
  rounds: number;
  /** member → one packed run (or "") per round */
  members: Record<string, string[]>;
  /** Your name in this league, on this device. */
  me: string | null;
}

const NAME = /^[\p{L}\p{N} .'_-]{1,16}$/u;
export const cleanName = (s: string): string => s.normalize("NFC").replace(/[^\p{L}\p{N} .'_-]/gu, "").replace(/\s+/g, " ").trim().slice(0, 16).trim();
const LETTERS = "abcdefghijkmnpqrstuvwxyz23456789";
export const newLeagueId = (random: () => number = Math.random): string => Array.from({ length: 8 }, () => LETTERS[Math.floor(random() * LETTERS.length)]).join("");

export function newLeague(name: string, rounds: number, me: string, id = newLeagueId()): League {
  const n = cleanName(me) || "1";
  return { id, name: cleanName(name) || "League", rounds, members: { [n]: Array<string>(rounds).fill("") }, me: n };
}

export function join(l: League, name: string): League | null {
  const n = cleanName(name);
  if (!n || (!(n in l.members) && Object.keys(l.members).length >= MAX_MEMBERS)) return null;
  return { ...l, me: n, members: n in l.members ? l.members : { ...l.members, [n]: Array<string>(l.rounds).fill("") } };
}

/** The first finished draft of a round is the one that counts. */
export function addRun(l: League, token: string): League {
  if (!l.me) return l;
  for (let r = 0; r < l.rounds; r++) {
    if (l.members[l.me]?.[r] || !verifyRun(token, l.id, r)) continue;
    const packed = packRun(token);
    if (!packed) continue;
    return { ...l, members: { ...l.members, [l.me]: l.members[l.me]!.map((x, i) => (i === r ? packed : x)) } };
  }
  return l;
}

/** Same result whatever the order in which copies arrive. */
export function merge(a: League, b: League): League {
  if (a.id !== b.id) return a;
  const members: League["members"] = {};
  for (const n of [...new Set([...Object.keys(a.members), ...Object.keys(b.members)])].sort().slice(0, MAX_MEMBERS)) {
    members[n] = Array.from({ length: a.rounds }, (_, r) => {
      const x = a.members[n]?.[r] ?? "";
      const y = b.members[n]?.[r] ?? "";
      return !x ? y : !y ? x : x < y ? x : y;
    });
  }
  return { ...a, members };
}

const to64 = (s: string) => {
  let bin = "";
  for (const b of new TextEncoder().encode(s)) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
const from64 = (s: string) => new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4)), (c) => c.charCodeAt(0)));

export const encodeLeague = (l: League): string => to64(JSON.stringify([1, l.id, l.name, l.rounds, Object.entries(l.members)]));

/** Reads a league from a link or a pasted text. Runs that do not replay are dropped. */
export function decodeLeague(text: string): League | null {
  const code = text.trim().split("#l-").pop()!.split(/\s/)[0]!;
  if (code.length > 12000 || !/^[A-Za-z0-9_-]{20,}$/.test(code)) return null;
  try {
    const x = JSON.parse(from64(code)) as unknown;
    if (!Array.isArray(x) || x[0] !== 1) return null;
    const [, id, name, rounds, list] = x as [number, unknown, unknown, unknown, unknown];
    if (typeof id !== "string" || !/^[a-z2-9]{8}$/.test(id) || typeof name !== "string" || !NAME.test(name)) return null;
    if (!LEAGUE_ROUNDS.includes(rounds as 3) || !Array.isArray(list) || list.length > MAX_MEMBERS) return null;
    const members: League["members"] = {};
    for (const row of list as unknown[]) {
      const [n, runs] = (Array.isArray(row) ? row : []) as [unknown, unknown];
      if (typeof n !== "string" || !NAME.test(n) || !Array.isArray(runs)) return null;
      members[n] = Array.from({ length: rounds as number }, (_, r) => (typeof runs[r] === "string" && scoreOf(id, r, runs[r] as string) !== null ? (runs[r] as string) : ""));
    }
    return { id, name, rounds: rounds as number, members, me: null };
  } catch {
    return null;
  }
}

const scores = new Map<string, number | null>();
export function scoreOf(id: string, round: number, packed: string): number | null {
  if (!packed) return null;
  const k = `${id}:${round}:${packed}`;
  let s = scores.get(k);
  if (s === undefined) {
    const token = unpackRun(packed, id, round);
    s = token ? (verifyRun(token, id, round)?.points ?? null) : null;
    scores.set(k, s);
  }
  return s;
}

export interface Standing {
  name: string;
  /** Season points on each round, null while it has not been played. */
  rounds: (number | null)[];
  /** Place points on each round. */
  places: number[];
  total: number;
  sum: number;
  wins: number;
}
export function standings(l: League): Standing[] {
  const rows = Object.entries(l.members).map(([name, runs]) => ({ name, rounds: runs.map((p, r) => scoreOf(l.id, r, p)) }));
  return rows
    .map(({ name, rounds }): Standing => {
      const places = rounds.map((pts, r) => (pts === null ? 0 : (PLACE_POINTS[rows.filter((o) => (o.rounds[r] ?? -1) > pts).length] ?? 0)));
      return { name, rounds, places, total: places.reduce((a, b) => a + b, 0), sum: rounds.reduce<number>((a, b) => a + (b ?? 0), 0), wins: places.filter((x) => x === PLACE_POINTS[0]).length };
    })
    .sort((a, b) => b.total - a.total || b.wins - a.wins || b.sum - a.sum || a.name.localeCompare(b.name));
}
/** First round you have not played. */
export const nextRound = (l: League): number | null => {
  const i = l.me ? l.members[l.me]!.findIndex((x) => !x) : -1;
  return i < 0 ? null : i;
};
