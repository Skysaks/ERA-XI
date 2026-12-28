/** Extra Time progress: this device only, separate from the main profile so neither can damage the other. */
import type { Dynasty } from "./dynasty";

export interface ThreadDay {
  links: number;
  par: number;
  hinted: boolean;
}
export interface MysteryDay {
  /** Guesses made, in order. */
  guesses: string[];
  won: boolean;
  over: boolean;
}
export interface GamesStore {
  v: 1;
  thread: Record<string, ThreadDay>;
  mystery: Record<string, MysteryDay>;
  dynasty: { best: number; complete: number; current: Dynasty | null };
  cup: { played: number; won: number; best: number };
}

const KEY = "eraxi.extra.v1";
export const emptyStore = (): GamesStore => ({ v: 1, thread: {}, mystery: {}, dynasty: { best: 0, complete: 0, current: null }, cup: { played: 0, won: 0, best: -1 } });

export function parseStore(raw: string | null): GamesStore {
  const base = emptyStore();
  if (!raw) return base;
  try {
    const x = JSON.parse(raw) as Partial<GamesStore>;
    if (x.v !== 1) return base;
    return { v: 1, thread: { ...x.thread }, mystery: { ...x.mystery }, dynasty: { ...base.dynasty, ...x.dynasty }, cup: { ...base.cup, ...x.cup } };
  } catch {
    return base;
  }
}

export function loadGames(): GamesStore {
  try {
    return parseStore(window.localStorage.getItem(KEY));
  } catch {
    return emptyStore();
  }
}

/** Keeps the last 60 days of each daily: enough for any streak shown. */
const trim = <T,>(days: Record<string, T>): Record<string, T> => Object.fromEntries(Object.entries(days).sort(([a], [b]) => (a < b ? 1 : -1)).slice(0, 60));

export function saveGames(s: GamesStore): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify({ ...s, thread: trim(s.thread), mystery: trim(s.mystery) }));
  } catch {
    /* private mode or a full disk: the game still works, only the record is lost */
  }
}

/** Consecutive days done, ending today or yesterday. */
export function streak(done: (day: string) => boolean, today: string): number {
  const at = (n: number) => new Date(Date.parse(`${today}T00:00:00Z`) - n * 86_400_000).toISOString().slice(0, 10);
  let i = done(today) ? 0 : 1;
  const start = i;
  while (done(at(i))) i++;
  return i - start;
}
