"use client";

import { useEffect, useState } from "react";
import type { DraftState } from "@/types";
import { formationOf, getFormation } from "@/engine";
import { parSteps, type Par } from "@/games/par";
import { inSlices } from "@/shell/slices";
import { Pitch } from "../Pitch";
import { useExtra } from "./kit";

/** Under a result: how much of the draw this XI got out of its offers, and the best XI that was there. */
export function ParOfDraw({ draft, onCup }: { draft: DraftState; onCup: () => void }) {
  const { g } = useExtra();
  const [par, setPar] = useState<Par | null>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    // After the score is on screen, and in slices: scrolling never waits for it.
    let stop = () => {};
    const id = setTimeout(() => (stop = inSlices(parSteps(draft), setPar)), 350);
    return () => {
      clearTimeout(id);
      stop();
    };
  }, [draft]);
  return (
    <section className="mt-2 rounded-[14px] border border-line bg-ink-2 px-4 py-3" aria-busy={!par}>
      <div className="flex items-center gap-4">
        <span className="font-display text-[40px] font-extrabold leading-none text-chalk tnum">{par ? `${par.share}%` : "–"}</span>
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-[18px] font-bold leading-tight">{g("par.title")}</h2>
          <p className="min-h-[34px] text-[12.5px] leading-snug text-ash-2">
            {par && (par.changed === 0 ? g("par.perfect") : g("par.detail", { yours: Math.round(par.yours), best: Math.round(par.best) }))}
          </p>
        </div>
      </div>
      <div className="mt-2 flex flex-wrap gap-x-5">
        {par && par.changed > 0 && (
          <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="min-h-11 text-[14px] font-semibold text-chalk hover:text-volt">
            {g(open ? "par.hide" : "par.show")}
          </button>
        )}
        <button type="button" data-action="result-cup" onClick={onCup} className="min-h-11 text-left text-[14px] font-semibold text-chalk hover:text-volt">
          {g("result.cup")}
        </button>
      </div>
      {open && par && <Pitch formation={getFormation(formationOf(draft))} players={par.lineup} variant="draft" showRatings className="mt-2 h-[340px] w-full" />}
    </section>
  );
}
