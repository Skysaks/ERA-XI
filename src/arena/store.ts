/** Arena progress: this device only, under its own key, apart from the profile and from Extra Time. */
import { lifeValid, type Life } from "./life";
import { addRun, type League } from "./league";
import { isLeagueRun } from "./leagueGame";
import { readRaw, writeRaw } from "./disk";

export interface GridDay {
  /** Person in each square, or null. */
  cells: (string | null)[];
  tries: number;
  over: boolean;
  score: number;
}
export interface SheetDay {
  found: string[];
  total: number;
  hint: boolean;
}
export interface QuizDay {
  points: number;
  marks: boolean[];
}
export interface ArenaStore {
  v: 1;
  grid: Record<string, GridDay>;
  sheet: Record<string, SheetDay>;
  quiz: Record<string, QuizDay>;
  life: { day: Record<string, number>; best: number; current: Life | null };
  /** `current` is an unfinished sale, checked by the screen that reads it. */
  auction: { played: number; won: number; current: unknown };
  window: { played: number; best: number };
  live: { played: number; won: number };
  quizBest: number;
  leagues: Record<string, League>;
}
export const emptyArena = (): ArenaStore => ({
  v: 1,
  grid: {},
  sheet: {},
  quiz: {},
  life: { day: {}, best: 0, current: null },
  auction: { played: 0, won: 0, current: null },
  window: { played: 0, best: 0 },
  live: { played: 0, won: 0 },
  quizBest: 0,
  leagues: {},
});

export function parseArena(x: unknown): ArenaStore {
  const base = emptyArena();
  const s = x as Partial<ArenaStore> | null;
  if (!s || typeof s !== "object" || s.v !== 1) return base;
  const life = { ...base.life, ...s.life };
  if (life.current && !lifeValid(life.current)) life.current = null;
  return {
    v: 1,
    grid: { ...s.grid },
    sheet: { ...s.sheet },
    quiz: { ...s.quiz },
    life,
    auction: { ...base.auction, ...s.auction },
    window: { ...base.window, ...s.window },
    live: { ...base.live, ...s.live },
    quizBest: Number(s.quizBest) || 0,
    leagues: { ...s.leagues },
  };
}
export const loadArena = (): ArenaStore => parseArena(readRaw());

/** Sixty days of each daily are enough for any streak shown; twenty leagues for any group of friends. */
const recent = <T,>(days: Record<string, T>, n = 60): Record<string, T> => Object.fromEntries(Object.entries(days).sort(([a], [b]) => (a < b ? 1 : -1)).slice(0, n));
export function saveArena(s: ArenaStore): void {
  writeRaw({ ...s, grid: recent(s.grid), sheet: recent(s.sheet), quiz: recent(s.quiz), life: { ...s.life, day: recent(s.life.day) }, leagues: Object.fromEntries(Object.entries(s.leagues).slice(-20)) });
}

/** A finished draft goes to the league it was drawn for. Called once, when the season is over. */
export function collectRun(token: string): string | null {
  if (!isLeagueRun(token)) return null;
  const s = loadArena();
  for (const [id, l] of Object.entries(s.leagues)) {
    const next = addRun(l, token);
    if (next === l) continue;
    saveArena({ ...s, leagues: { ...s.leagues, [id]: next } });
    return id;
  }
  return null;
}
