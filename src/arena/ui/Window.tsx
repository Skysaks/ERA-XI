"use client";

import { useMemo, useState } from "react";
import { versionOf } from "../facts";
import { MOVES, lastRun, market, secondHalf, type Signing } from "../window";
import { Gain } from "./Live";
import { Button, ShareButton, Shell, css, useArena, type ArenaProps } from "./kit";

export function WindowScreen({ onBack, runs, update, onPerson }: ArenaProps) {
  const { a, side } = useArena();
  const run = useMemo(() => lastRun(runs), [runs]);
  const [signed, setSigned] = useState<Signing[]>([]);
  const [over, setOver] = useState(false);
  const lineup = useMemo(() => signed.reduce((l, s) => l.map((k, i) => (i === s.slot ? s.key : k)), run?.lineup ?? []), [run, signed]);
  const offers = useMemo(() => (run ? market(run, lineup) : []), [run, lineup]);
  const result = useMemo(() => (run && over ? secondHalf(run, lineup) : null), [run, over, lineup]);
  const half = useMemo(() => (run ? secondHalf(run, run.lineup) : null), [run]);

  if (!run || !half)
    return (
      <Shell title={a("window.name")} onBack={onBack}>
        <p className="text-[15.5px] leading-snug text-ash-2">{a("window.none")}</p>
      </Shell>
    );
  return (
    <Shell title={a("window.name")} onBack={onBack}>
      {result ? (
        <section className="flex flex-col gap-4 animate-pop" data-window-result>
          <dl className={`${css.hero} grid grid-cols-2 gap-3 p-4`}>
            <div className="flex flex-col">
              <dd className={`${css.num} order-1 text-[46px] text-ash-2`}>{result.before}</dd>
              <dt className="order-2 mt-1 text-[13px] text-ash-2">{a("window.before")}</dt>
            </div>
            <div className="flex flex-col">
              <dd className={`${css.num} order-1 text-[64px] leading-[0.75] ${result.after >= result.before ? css.mine : css.lose}`}>{result.after}</dd>
              <dt className="order-2 mt-1 text-[13px] text-ash-2">{a("window.after")}</dt>
            </div>
            <p className="tnum col-span-2 text-[15px]">{result.record.join(" – ")}</p>
          </dl>
          {result.turned.length ? (
            <div>
              <h2 className={`${css.h2} mb-1`}>{a("window.turned")}</h2>
              <ul>
                {result.turned.map((t, i) => (
                  <li key={i} className="flex items-baseline gap-3 border-b border-line py-2 text-[15px]">
                    <span className="min-w-0 flex-1 truncate">{t.opponent}</span>
                    <span className="tnum text-ash">{t.was}</span>
                    <span className={`tnum font-semibold ${t.up ? css.mine : css.lose}`}>{t.now}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="text-[15px] text-ash-2">{a("window.same")}</p>
          )}
          <div className="grid grid-cols-2 gap-2">
            <Button onClick={() => (setOver(false), setSigned([]))} className="h-[54px]! px-2! text-[20px]!">
              {a("again")}
            </Button>
            <ShareButton text={() => a("window.share", { a: result.before, b: result.after })} />
          </div>
        </section>
      ) : (
        <div className="flex flex-col gap-4">
          <section className={`${css.hero} flex items-end justify-between gap-3 p-4`}>
            <div>
              <p className="text-[14px] text-ash-2">{a("window.first")}</p>
              <p className={`${css.num} text-[48px]`}>{a("points", { n: half.first })}</p>
            </div>
            <p className="text-[14.5px]" role="status">
              {a("window.moves", { n: MOVES - signed.length })}
            </p>
          </section>
          <p className="text-[14px] leading-snug text-ash-2">{a("window.luck")}</p>
          {signed.length > 0 && (
            <ul className="flex flex-col gap-1.5">
              {signed.map((s) => (
                <li key={s.key} className={`${css.row} justify-between`}>
                  <span className="min-w-0 truncate text-[15.5px]">{a("window.in", { name: s.name, out: s.out })}</span>
                  <Gain n={s.gain} />
                </li>
              ))}
            </ul>
          )}
          <Button
            onClick={() => {
              setOver(true);
              const pts = secondHalf(run, lineup).after;
              update((x) => ({ ...x, window: { played: x.window.played + 1, best: Math.max(x.window.best, pts) } }));
            }}
            disabled={!signed.length}
            className={css.action}
            data-window-play
          >
            {a("window.play")}
          </Button>
          {signed.length > 0 && (
            <button type="button" className={`${css.quiet} -mt-2 self-start`} onClick={() => setSigned(signed.slice(0, -1))}>
              {a("window.undo")}
            </button>
          )}
          {signed.length < MOVES && (
            <section>
              <h2 className={`${css.h2} mb-2`}>{a("window.market")}</h2>
              <ul className="flex flex-col gap-1.5">
                {offers.map((o) => (
                  <li key={o.key} className="flex gap-1.5">
                    <button type="button" data-sign={o.key} onClick={() => setSigned([...signed, o])} className={`${css.row} flex-1 hover:border-chalk/40`}>
                      <span className={`${css.num} w-8 shrink-0 text-[22px]`}>{o.rating}</span>
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="truncate text-[15.5px] font-semibold">{a("window.in", { name: o.name, out: o.out })}</span>
                        <span className="truncate text-[12.5px] text-ash-2">{side(o.side)}</span>
                      </span>
                      <span className="flex flex-col items-end text-[12px] text-ash-2">
                        <Gain n={o.gain} />
                      </span>
                    </button>
                    <button type="button" aria-label={o.name} onClick={() => onPerson(versionOf(o.key)!.person)} className={`grid w-11 shrink-0 place-items-center ${css.cell} text-ash-2 hover:text-chalk`}>
                      <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden>
                        <path d="M10 9v5M10 6v.01" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                        <circle cx="10" cy="10" r="8" fill="none" stroke="currentColor" strokeWidth="1.5" />
                      </svg>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </Shell>
  );
}
