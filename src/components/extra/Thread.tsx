"use client";

import { useMemo, useState } from "react";
import { dailyKey, freshSeed } from "@/engine";
import { distancesFrom, threadAnswer, threadHint, threadPuzzle } from "@/games/thread";
import { erasOf, getPerson, squadOf } from "@/games/world";
import type { GamesStore } from "@/games/store";
import { Button } from "../ui";
import { PersonRow, ShareButton, Shell, SideRow, dayLabel, useExtra } from "./kit";

interface Step {
  via: string;
  person: string;
}

export function Thread({ onBack, store, update, today }: { onBack: () => void; store: GamesStore; update: (fn: (s: GamesStore) => GamesStore) => void; today: string }) {
  const { g, side, lang } = useExtra();
  // The day's puzzle first; once it is done, as many others as you like.
  const [seed, setSeed] = useState(() => (store.thread[today] ? freshSeed() : `day-${today}`));
  const daily = seed === `day-${today}`;
  const puzzle = useMemo(() => threadPuzzle(seed), [seed]);
  const [steps, setSteps] = useState<Step[]>([]);
  const [via, setVia] = useState<string | null>(null);
  const [hint, setHint] = useState<string | null>(null);
  const [hinted, setHinted] = useState(false);

  const at = steps.at(-1)?.person ?? puzzle.from;
  const won = at === puzzle.to;
  const target = getPerson(puzzle.to);
  const used = new Set([puzzle.from, ...steps.map((s) => s.person)]);

  const choose = (person: string) => {
    const next = [...steps, { via: via!, person }];
    setSteps(next);
    setVia(null);
    setHint(null);
    if (person === puzzle.to && daily && !store.thread[today]) update((s) => ({ ...s, thread: { ...s.thread, [today]: { links: next.length, par: puzzle.par, hinted } } }));
  };
  const reset = (s: string) => {
    setSeed(s);
    setSteps([]);
    setVia(null);
    setHint(null);
    setHinted(false);
  };

  const mates = via ? squadOf(via).filter((m) => !used.has(m)).map(getPerson).sort((a, b) => Number(b.id === puzzle.to) - Number(a.id === puzzle.to) || b.peak - a.peak) : [];

  return (
    <Shell title={g("thread.name")} onBack={onBack} right={<span className="shrink-0 text-[12.5px] text-ash">{daily ? dayLabel(dailyKey(new Date()), lang) : g("random")}</span>}>
      <div className="mb-3 grid grid-cols-[1fr_auto_1fr] items-stretch gap-2 rounded-[14px] bg-pitch px-3 py-3">
        <Endpoint label={g("thread.from")} name={getPerson(puzzle.from).name} />
        <div className="flex flex-col items-center justify-center">
          <span className="font-display text-[34px] font-extrabold leading-none text-volt tnum">{steps.length}</span>
          <span className="mt-0.5 whitespace-nowrap text-[11px] text-ash-2">{g("thread.par", { n: puzzle.par })}</span>
        </div>
        <Endpoint label={g("thread.to")} name={target.name} right />
      </div>

      {steps.length > 0 && (
        <ol className="mb-3 flex flex-col">
          <Knot name={getPerson(puzzle.from).name} />
          {steps.map((s, i) => (
            <Knot key={i} via={side(s.via)} name={getPerson(s.person).name} last={i === steps.length - 1 && won} />
          ))}
        </ol>
      )}

      {won ? (
        <section className="flex flex-col gap-3 animate-rise">
          <p className="font-display text-[30px] font-extrabold uppercase leading-none">
            {steps.length <= puzzle.par ? <span className="text-volt">{g("thread.wonPar")}</span> : g("thread.wonOver", { n: steps.length - puzzle.par })}
          </p>
          {steps.length > puzzle.par && (
            <div>
              <p className="mb-1 text-[13px] text-ash-2">{g("thread.answer")}</p>
              <ol className="flex flex-col">
                {threadAnswer(puzzle).map((s) => (
                  <Knot key={s.person} via={s.via ? side(s.via) : undefined} name={getPerson(s.person).name} />
                ))}
              </ol>
            </div>
          )}
          <div className="grid grid-cols-2 gap-2">
            <Button onClick={() => reset(freshSeed())} className="h-[54px] px-2 text-[20px]">
              {g("random")}
            </Button>
            <ShareButton
              text={() =>
                g("thread.share", { day: daily ? dayLabel(today, lang) : "", from: getPerson(puzzle.from).name, to: target.name, links: steps.length, par: puzzle.par }) + (hinted ? ` · ${g("thread.hinted")}` : "")
              }
            />
          </div>
        </section>
      ) : (
        <section className="flex flex-col gap-2">
          <div className="flex min-h-11 items-center justify-between gap-2">
            <h2 className="text-[14px] text-ash-2">{via ? g("thread.pickMate") : g("thread.pickSide")}</h2>
            <div className="flex shrink-0">
              {(steps.length > 0 || via) && (
                <button
                  type="button"
                  onClick={() => {
                    if (via) setVia(null);
                    else setSteps(steps.slice(0, -1));
                    setHint(null);
                  }}
                  className="min-h-11 px-2 text-[13px] text-ash-2 hover:text-chalk"
                >
                  {g("thread.undo")}
                </button>
              )}
              {!via && (
                <button
                  type="button"
                  onClick={() => {
                    setHint(threadHint(at, puzzle.to));
                    setHinted(true);
                  }}
                  className="min-h-11 pl-2 text-[13px] text-ash-2 hover:text-chalk"
                >
                  {g("thread.hint")}
                </button>
              )}
            </div>
          </div>
          {hint && !via && (
            <p role="status" className="rounded-[10px] bg-volt/10 px-3 py-2 text-[13.5px] text-volt">
              {g("thread.hintIs", { side: side(hint) })}
            </p>
          )}
          {!via
            ? erasOf(getPerson(at)).map((e) => <SideRow key={e.id} eraId={e.id} onClick={() => setVia(e.id)} />)
            : mates.map((p) => <PersonRow key={p.id} person={p} onClick={() => choose(p.id)} />)}
        </section>
      )}
    </Shell>
  );
}

/** How far a player is from the target — used by tests and the almanac. */
export const linksBetween = (a: string, b: string) => distancesFrom(a).get(b) ?? null;

function Endpoint({ label, name, right = false }: { label: string; name: string; right?: boolean }) {
  return (
    <div className={`flex min-w-0 flex-col justify-center ${right ? "text-right" : ""}`}>
      <span className="text-[11.5px] text-ash-2">{label}</span>
      <span className="font-display text-[21px] font-extrabold uppercase leading-[1.02] [overflow-wrap:anywhere]">{name}</span>
    </div>
  );
}

function Knot({ via, name, last = false }: { via?: string; name: string; last?: boolean }) {
  return (
    <li className="flex flex-col animate-rise">
      {via && (
        <span className="ml-[5px] flex min-h-8 items-center border-l-2 border-pitch-line pl-4 text-[12.5px] text-ash-2">{via}</span>
      )}
      <span className="flex items-center gap-2.5">
        <span className={`size-3 shrink-0 rounded-full ${last ? "bg-volt" : "bg-chalk"}`} aria-hidden />
        <span className={`font-display text-[19px] font-bold leading-tight ${last ? "text-volt" : ""}`}>{name}</span>
      </span>
    </li>
  );
}
