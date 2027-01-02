"use client";

import { useMemo, useState } from "react";
import { factOf, newSeed } from "../facts";
import { GRID_TRIES, makeGrid, originality, threeInRow, type Criterion } from "../grid";
import type { ArenaStore } from "../store";
import { Choice, useStage } from "./parts";
import { Button, PersonSearch, ShareButton, Shell, css, dayLabel, useArena, type ArenaProps } from "./kit";

type Mode = "daily" | "free" | "two";
type Cells = (string | null)[];
const EMPTY: Cells = Array<string | null>(9).fill(null);

export const gridScore = (cells: Cells, answers: string[][]) => Math.round(cells.reduce((s, id, i) => s + (id ? originality(answers[i]!, id) : 0), 0) / 9);
export const gridMarks = (cells: Cells) => [0, 3, 6].map((r) => cells.slice(r, r + 3).map((x) => (x ? "🟩" : "⬛")).join("")).join("\n");

export function GridScreen({ onBack, store, update, today, onPerson }: ArenaProps) {
  const { a, lang, team, country, line } = useArena();
  const saved = store.grid[today];
  const [mode, setMode] = useState<Mode>(saved?.over ? "free" : "daily");
  const [free, setFree] = useState(newSeed);
  const seed = mode === "daily" ? `day-${today}` : free;
  const grid = useMemo(() => makeGrid(seed), [seed]);
  const fresh = () => ({ cells: [...EMPTY], tries: GRID_TRIES, owner: Array<0 | 1 | null>(9).fill(null), turn: 0 as 0 | 1, over: false });
  const [game, setGame] = useState(() => (saved && !saved.over ? { ...fresh(), cells: known(saved.cells), tries: saved.tries } : fresh()));
  const [at, setAt] = useState<number | null>(null);
  const [note, setNote] = useState("");

  const shown = mode === "daily" && saved?.over ? { ...game, cells: known(saved.cells), tries: saved.tries, over: true } : game;
  const row3 = mode === "two" ? threeInRow(shown.owner) : null;
  const over = shown.over || Boolean(row3) || shown.cells.every(Boolean) || (mode !== "two" && shown.tries === 0);
  const used = useMemo(() => new Set(shown.cells.filter((x): x is string => Boolean(x))), [shown.cells]);
  useStage(`${over}${used.size}`);
  const score = gridScore(shown.cells, grid.cells);
  const label = (c: Criterion): string => {
    switch (c.k) {
      case "team":
        return team(c.v);
      case "nat":
        return country(c.v);
      case "line":
        return line(c.v);
      case "decade":
        return a("crit.decade", { n: c.v });
      case "star":
        return a("crit.star", { n: c.v });
      case "moves":
        return a("crit.moves", { n: c.v });
    }
  };
  const persist = (cells: Cells, tries: number, end: boolean) => {
    if (mode !== "daily") return;
    update((s: ArenaStore) => ({ ...s, grid: { ...s.grid, [today]: { cells, tries, over: end, score: gridScore(cells, grid.cells) } } }));
  };
  const begin = (m: Mode) => {
    setMode(m);
    setFree(newSeed());
    setGame(m === "daily" && saved && !saved.over ? { ...fresh(), cells: known(saved.cells), tries: saved.tries } : fresh());
    setAt(null);
    setNote("");
  };
  const answer = (id: string, name: string) => {
    if (at === null) return;
    const right = grid.cells[at]!.includes(id);
    const cells = right ? game.cells.map((x, i) => (i === at ? id : x)) : game.cells;
    const owner = right ? game.owner.map((x, i) => (i === at ? game.turn : x)) : game.owner;
    const tries = mode === "two" ? game.tries : game.tries - 1;
    const end = cells.every(Boolean) || (mode !== "two" && tries === 0);
    setGame({ cells, owner, tries, turn: mode === "two" ? ((1 - game.turn) as 0 | 1) : 0, over: end });
    persist(cells, tries, end);
    setNote(right ? "" : a("grid.wrong", { name }));
    if (right || end) setAt(null);
  };
  const stop = () => {
    setGame({ ...game, over: true });
    persist(game.cells, game.tries, true);
    setAt(null);
  };
  const who = (i: 0 | 1) => a(i ? "grid.p1" : "grid.p0");

  return (
    <Shell title={a("grid.name")} onBack={onBack} right={<span className="shrink-0 text-[13px] text-ash">{mode === "daily" ? dayLabel(today, lang) : ""}</span>}>
      <div className="mb-3">
        <Choice value={mode} label={a("grid.name")} onPick={begin} options={[{ v: "daily", label: a("daily") }, { v: "free", label: a("free") }, { v: "two", label: a("grid.two") }]} />
      </div>
      {mode === "two" && !used.size && <p className="mb-3 text-[14px] leading-snug text-ash-2">{a("grid.twoNote")}</p>}

      <table className="w-full table-fixed border-separate border-spacing-1" data-grid>
        <thead>
          <tr>
            <td className="w-[23%]" />
            {grid.cols.map((c, i) => (
              <th key={i} scope="col" className={`${css.display} h-14 px-0.5 align-bottom ${css.gridHead} leading-[1.05] [overflow-wrap:anywhere]`}>
                {label(c)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {grid.rows.map((r, ri) => (
            <tr key={ri}>
              <th scope="row" className={`${css.display} pr-1 text-left ${css.gridHead} leading-[1.05] [overflow-wrap:anywhere]`}>
                {label(r)}
              </th>
              {grid.cols.map((c, ci) => {
                const i = ri * 3 + ci;
                const id = shown.cells[i];
                const p = id ? factOf(id) : null;
                const ask = a("grid.ask", { row: label(r), col: label(c) });
                const line3 = row3?.line.includes(i);
                return (
                  <td key={ci} className="p-0">
                    <button
                      type="button"
                      data-cell={i}
                      aria-label={p ? `${ask}: ${p.name}` : ask}
                      aria-pressed={at === i}
                      disabled={!p && over}
                      onClick={() => (p ? onPerson(p.id) : (setAt(at === i ? null : i), setNote("")))}
                      className={`flex aspect-square w-full flex-col items-center justify-center gap-0.5 p-1 text-center transition-colors ${css.cell} ${
                        p ? (mode === "two" ? (shown.owner[i] ? "bg-chalk text-ink" : css.good) : line3 ? css.good : css.hero) : at === i ? "border-chalk bg-chalk/10" : over ? "opacity-60" : "hover:border-chalk/40"
                      } ${line3 ? "outline-2 outline-offset-1 outline-chalk" : ""}`}
                    >
                      {p ? (
                        <>
                          <span className={`${css.display} max-w-full text-[14px] leading-[1.02] [overflow-wrap:anywhere] min-[420px]:text-[17px]`}>{short(p.name)}</span>
                          {mode !== "two" && <span className="tnum text-[12.5px] opacity-90">{originality(grid.cells[i]!, p.id)}</span>}
                        </>
                      ) : over ? (
                        <span className="max-w-full text-[12px] leading-tight text-ash-2 [overflow-wrap:anywhere]">{short(factOf(grid.cells[i]![0]!)!.name)}</span>
                      ) : (
                        <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden className="text-ash">
                          <path d="M9 3v12M3 9h12" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                        </svg>
                      )}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>

      <div role="status" className="min-h-6 pt-2 text-[14px]">
        {note && <p className={css.lose}>{note}</p>}
      </div>
      {over ? (
        <section className="mt-1 flex flex-col gap-3 animate-pop">
          {mode === "two" ? (
            <p className={`${css.huge} text-[34px]`}>{row3 ? a("grid.won", { who: who(row3.side) }) : a("grid.draw")}</p>
          ) : (
            <dl className="grid grid-cols-2 gap-3">
              <div className="flex flex-col">
                <dd className={`${css.num} text-[44px]`}>{score}</dd>
                <dt className="mt-1 text-[13px] text-ash-2">{a("grid.score")}</dt>
              </div>
              <p className="self-center text-[15px]">{a("grid.filled", { n: used.size })}</p>
            </dl>
          )}
          <div className="grid grid-cols-2 gap-2">
            <Button onClick={() => begin(mode === "two" ? "two" : "free")} className="h-[54px]! px-2! text-[20px]!">
              {a("again")}
            </Button>
            {mode !== "two" && <ShareButton text={() => `${a("grid.share", { day: mode === "daily" ? dayLabel(today, lang) : a("free"), n: used.size, s: score })}\n${gridMarks(shown.cells)}`} />}
          </div>
          {mode !== "two" && <p className="text-[13px] leading-snug text-ash">{a("grid.scoreNote")}</p>}
        </section>
      ) : at === null ? (
        <div className="flex items-center justify-between gap-3 text-[14.5px] text-ash-2">
          <p>{mode === "two" ? a("grid.turn", { who: who(game.turn) }) : `${a("grid.pick")}. ${a("grid.tries", { n: game.tries })}.`}</p>
          {mode !== "two" && game.tries < GRID_TRIES && (
            <button type="button" className={css.quiet} onClick={stop}>
              {a("grid.giveUp")}
            </button>
          )}
        </div>
      ) : (
        <section className="flex flex-col gap-2 animate-rise">
          <p className="text-[14.5px] text-ash-2">
            {mode === "two" && <b className="text-chalk">{a("grid.turn", { who: who(game.turn) })}. </b>}
            {a("grid.ask", { row: label(grid.rows[Math.floor(at / 3)]!), col: label(grid.cols[at % 3]!) })}
          </p>
          <PersonSearch key={at} onPick={(p) => answer(p.id, p.name)} exclude={used} autoFocus />
        </section>
      )}
    </Shell>
  );
}
const known = (cells: Cells): Cells => Array.from({ length: 9 }, (_, i) => (cells[i] && factOf(cells[i]!) ? cells[i]! : null));
const short = (name: string) => {
  const w = name.split(" ");
  return w.length > 1 && name.length > 11 ? w.slice(1).join(" ") : name;
};
