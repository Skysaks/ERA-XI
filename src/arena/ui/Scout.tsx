"use client";

import { useDeferredValue, useMemo, useState } from "react";
import { factOf } from "../facts";
import type { ArenaKey } from "../i18n";
import { search, understand, type Chip } from "../scout";
import { Shell, css, useArena, type ArenaProps } from "./kit";

const SHOWN = 60;
export function ScoutScreen({ onBack, onPerson, q: q0 = "" }: ArenaProps & { q?: string }) {
  const { a, lang, side, team, country, pos } = useArena();
  const [q, setQ] = useState(q0);
  const text = useDeferredValue(q);
  const u = useMemo(() => understand(text), [text]);
  const { found, total } = useMemo(() => search(u, SHOWN), [u]);
  const label = (c: Chip): string => {
    switch (c.k) {
      case "pos":
        return c.v.map(pos).join(" / ");
      case "nat":
        return country(c.v);
      case "decade":
        return a("crit.decade", { n: c.v });
      case "year":
        return String(c.v);
      case "min":
        return a("chip.min", { n: c.v });
      case "max":
        return a("chip.max", { n: c.v });
      case "team":
        return team(c.v);
      case "mate":
        return a("chip.mate", { x: factOf(c.v)!.name });
      case "quality":
        return a(`q.${c.v}` as ArenaKey);
    }
  };
  const quality = u.chips.find((c) => c.k === "quality");
  return (
    <Shell title={a("scout.name")} onBack={onBack}>
      <label className="flex flex-col gap-2">
        <span className="text-[15px] text-ash-2">{a("scout.tag")}</span>
        <textarea value={q} onChange={(e) => setQ(e.target.value)} rows={2} aria-label={a("scout.ask")} placeholder={a("scout.ex0")} autoCorrect="off" spellCheck={false} lang={lang} className={`${css.input} h-auto! min-h-[76px] resize-none py-3 leading-snug`} data-scout />
      </label>
      {!q.trim() ? (
        <ul className="mt-3 flex flex-col gap-1.5">
          {([0, 1, 2, 3] as const).map((i) => (
            <li key={i}>
              <button type="button" onClick={() => setQ(a(`scout.ex${i}`))} className={`${css.row} text-[15px] leading-snug text-ash-2 hover:border-chalk/40 hover:text-chalk`}>
                {a(`scout.ex${i}`)}
              </button>
            </li>
          ))}
          <li className="mt-1 text-[13px] text-ash">{a("scout.local")}</li>
        </ul>
      ) : (
        <>
          <div className="mt-3 flex flex-wrap items-center gap-1.5" aria-label={a("scout.heard")} role="group">
            {u.chips.map((c, i) => (
              <span key={i} className={`inline-flex min-h-8 items-center rounded-full border px-3 text-[13.5px] font-semibold ${c.not ? "border-loss text-loss" : css.on}`}>
                {c.not ? a("chip.not", { x: label(c) }) : label(c)}
              </span>
            ))}
          </div>
          {u.lost.length > 0 && <p className="mt-2 text-[13.5px] text-ash-2">{a("scout.lost", { words: u.lost.join(", ") })}</p>}
          {u.chips.length > 0 && (
            <p role="status" className={`${css.display} mb-2 mt-4 text-[20px]`}>
              {total === 0 ? a("scout.none") : total === 1 ? a("scout.one") : a("scout.count", { n: total })}
            </p>
          )}
          <ul className="flex flex-col gap-1.5">
            {found.map((f) => (
              <li key={f.person.id}>
                <button type="button" onClick={() => onPerson(f.person.id)} className={`${css.row} hover:border-chalk/40`}>
                  <span className="w-9 shrink-0 text-center text-[13px] font-semibold text-ash-2">{pos(f.version.pos[0]!)}</span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className={`${css.display} truncate text-[19px] leading-tight`}>{f.person.name}</span>
                    <span className="truncate text-[12.5px] text-ash-2">{side(f.version.side)}</span>
                  </span>
                  {f.value !== null && quality && (
                    <span className="text-right text-[12.5px] leading-tight text-ash-2">
                      {label(quality)} <b className="tnum text-chalk">{f.value}</b>
                    </span>
                  )}
                  <span className={`${css.num} text-[21px]`}>{f.version.rating}</span>
                </button>
              </li>
            ))}
          </ul>
          {total > SHOWN && <p className="mt-3 text-[13px] text-ash">{a("scout.more", { n: SHOWN })}</p>}
        </>
      )}
    </Shell>
  );
}
