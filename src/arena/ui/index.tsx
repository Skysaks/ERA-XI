"use client";

import { useCallback, useState } from "react";
import { allSides } from "../facts";
import type { ArenaGame, ArenaScreen } from "../games";
import type { ArenaKey } from "../i18n";
import { loadArena, saveArena, type ArenaStore } from "../store";
import { AuctionScreen } from "./Auction";
import { GridScreen, gridMarks } from "./Grid";
import { LeagueScreen } from "./League";
import { LifeScreen } from "./Life";
import { LiveScreen } from "./LiveScreen";
import { QuizScreen } from "./Quiz";
import { ScoutScreen } from "./Scout";
import { SheetScreen } from "./Sheet";
import { WindowScreen } from "./Window";
import type { ArenaProps, AT } from "./kit";

export function useArenaStore(): [ArenaStore, ArenaProps["update"]] {
  const [store, setStore] = useState<ArenaStore>(loadArena);
  const update = useCallback<ArenaProps["update"]>((fn) => {
    setStore((prev) => {
      const next = fn(prev);
      saveArena(next);
      return next;
    });
  }, []);
  return [store, update];
}

export function Arena({ screen, ...props }: ArenaProps & { screen: ArenaScreen }) {
  switch (screen.id) {
    case "live":
      return <LiveScreen {...props} a={screen.a} b={screen.b} />;
    case "league":
      return <LeagueScreen {...props} code={screen.code} open={screen.open} />;
    case "scout":
      return <ScoutScreen {...props} q={screen.q} />;
    case "auction":
      return <AuctionScreen {...props} />;
    case "life":
      return <LifeScreen {...props} />;
    case "window":
      return <WindowScreen {...props} />;
    case "grid":
      return <GridScreen {...props} />;
    case "sheet":
      return <SheetScreen {...props} />;
    case "quiz":
      return <QuizScreen {...props} />;
  }
}

export interface DayEntry {
  id: ArenaGame;
  /** Result of the day, null while it is still to play. */
  result: string | null;
  played: (day: string) => boolean;
  /** One line for the shared card. */
  line: string;
}
/** The Arena's share of today's card. */
export function arenaDay(store: ArenaStore, today: string, a: AT): DayEntry[] {
  const g = store.grid[today];
  const s = store.sheet[today];
  const q = store.quiz[today];
  const l = store.life.day[today];
  const filled = g?.cells.filter(Boolean).length ?? 0;
  const row = (id: ArenaGame, result: string | null, played: (d: string) => boolean, marks = ""): DayEntry => ({ id, result, played, line: `${a(`${id}.name` as ArenaKey)} ${result ?? ""}${marks}` });
  return [
    row("grid", g?.over ? `${filled}/9 · ${g.score}` : null, (d) => Boolean(store.grid[d]?.over), g ? `\n${gridMarks(g.cells)}` : ""),
    row("sheet", s ? `${s.found.length}/${s.total}` : null, (d) => Boolean(store.sheet[d])),
    row("quiz", q ? a("points", { n: q.points }) : null, (d) => Boolean(store.quiz[d])),
    row("life", l === undefined ? null : a("points", { n: l }), (d) => d in store.life.day),
  ];
}
/** Short state shown next to a longer game on the hub. */
export function arenaNote(id: ArenaGame, s: ArenaStore, a: AT): string | undefined {
  switch (id) {
    case "auction":
      return s.auction.won ? `${s.auction.won}/${s.auction.played}` : undefined;
    case "life":
      return s.life.current && s.life.current.stage !== "over" ? a("life.age", { n: s.life.current.year - s.life.current.born }) : s.life.best ? a("points", { n: s.life.best }) : undefined;
    case "window":
      return s.window.best ? a("points", { n: s.window.best }) : undefined;
    case "live":
      return s.live.played ? `${s.live.won}/${s.live.played}` : undefined;
    case "league": {
      const n = Object.keys(s.leagues).length;
      return n ? String(n) : undefined;
    }
    default:
      return undefined;
  }
}
/** Reads the sides ahead while the hub is on screen. */
export function* warmArena(): Generator<undefined, void> {
  allSides();
  yield;
}
