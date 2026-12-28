"use client";

import { useEffect, useMemo, useState } from "react";
import type { FormationId } from "@/types";
import { freshSeed } from "@/engine";
import { MAX_GAMES, MIN_GAMES, TRAITS, choicesOf, doubleRun, meetDouble, type Choice, type Double as Learned } from "@/games/double";
import { Button } from "../ui";
import { Shell, useExtra } from "./kit";

/** Your double: what he learned from your runs, how well he knows you, and a run against him. */
export function Double({ tokens, formation, onBack, onPlay }: { tokens: readonly string[]; formation: FormationId; onBack: () => void; onPlay: (token: string) => void }) {
  const { g } = useExtra();
  const recent = useMemo(() => tokens.slice(0, MAX_GAMES), [tokens]);
  const [state, setState] = useState<{ done: number; learned: Learned | null } | null>(null);
  const [seen, setSeen] = useState(0);
  // One run per frame: the screen stays alive while he watches.
  useEffect(() => {
    let stop = false;
    const runs: Choice[][] = [];
    let i = 0;
    const step = () => {
      if (stop) return;
      if (i < recent.length) {
        const c = choicesOf(recent[i++]!);
        if (c?.length) runs.push(c);
        setSeen(i);
        setTimeout(step, 0);
      } else setState({ done: runs.length, learned: meetDouble(runs) });
    };
    setTimeout(step, 60);
    return () => {
      stop = true;
    };
  }, [recent]);
  const d = state?.learned ?? null;
  const strongest = d ? Math.max(...d.weights.map(Math.abs), 0.5) : 1;
  return (
    <Shell title={g("double.name")} onBack={onBack}>
      <p className="text-[15px] text-ash-2">{g("double.tag")}</p>
      {!state ? (
        <div className="mt-8" role="status">
          <p className="text-[15px]">{g("double.learning")}</p>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-ink-3">
            <div className="h-full origin-left bg-volt transition-transform duration-100" style={{ transform: `scaleX(${recent.length ? seen / recent.length : 1})` }} />
          </div>
        </div>
      ) : !d ? (
        <p className="mt-6 rounded-[14px] border border-line bg-ink-2 px-4 py-4 text-[16px] leading-relaxed">{g("double.need", { n: MIN_GAMES, have: state.done })}</p>
      ) : (
        <>
          <section className="mt-5 rounded-[14px] bg-pitch px-4 py-4">
            {d.accuracy !== null ? (
              <>
                <h2 className="font-display text-[30px] font-extrabold leading-none">{g("double.right", { n: d.accuracy })}</h2>
                <p className="mt-2 text-[13.5px] leading-snug text-ash-2">{g("double.rightNote", { c: d.chance })}</p>
              </>
            ) : (
              <h2 className="text-[16px] leading-snug">{g("double.rightLater")}</h2>
            )}
            <p className="mt-2 text-[13.5px] text-chalk">{g("double.seen", { games: d.games, n: d.choices })}</p>
          </section>
          <h2 className="mb-2 mt-6 font-display text-[22px] font-bold">{g("double.habits")}</h2>
          <ul className="flex flex-col gap-3">
            {TRAITS.map((k, i) => ({ k, w: d.weights[i]! }))
              .sort((a, b) => b.w - a.w)
              .map(({ k, w }) => (
                <li key={k}>
                  <div className="flex items-baseline justify-between text-[15px]">
                    <span>{g(`double.${k}`)}</span>
                    <span className="text-[13px] text-ash-2 tnum">{w < -0.05 ? g("double.less") : `${Math.round((100 * Math.max(0, w)) / strongest)}`}</span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-ink-3" aria-hidden>
                    <div className={`h-full origin-left ${w < 0 ? "bg-loss" : "bg-chalk"}`} style={{ transform: `scaleX(${Math.abs(w) / strongest})` }} />
                  </div>
                </li>
              ))}
          </ul>
          <Button className="mt-7 w-full" data-action="double-play" onClick={() => onPlay(doubleRun(d.weights, { seed: freshSeed(), formation, mode: "classic" }, g("double.name")))}>
            {g("double.play")}
          </Button>
          <p className="mt-2 text-center text-[13px] leading-snug text-ash-2">{g("double.playNote")}</p>
        </>
      )}
      <p className="mt-6 text-[12.5px] text-ash">{g("double.private")}</p>
    </Shell>
  );
}
