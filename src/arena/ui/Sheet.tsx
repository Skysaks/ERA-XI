"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { SPORT, lineOfPos, newSeed } from "../facts";
import { SHEET_SECONDS, initials, named, sheetSide } from "../sheet";
import { Countdown, clock } from "./parts";
import { Button, ShareButton, Shell, css, dayLabel, useArena, type ArenaProps } from "./kit";

export function SheetScreen({ onBack, store, update, today, onPerson }: ArenaProps) {
  const { a, lang, side, pos, line } = useArena();
  const saved = store.sheet[today];
  const [seed, setSeed] = useState(() => (saved ? newSeed() : `day-${today}`));
  const daily = seed === `day-${today}`;
  const s = useMemo(() => sheetSide(seed), [seed]);
  const [phase, setPhase] = useState<"ready" | "on" | "over">("ready");
  const [found, setFound] = useState<ReadonlySet<string>>(new Set());
  const [q, setQ] = useState("");
  const [left, setLeft] = useState(SHEET_SECONDS);
  const [hint, setHint] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const ends = useRef(0);

  useEffect(() => {
    if (phase !== "on") return;
    input.current?.focus();
    const t = setInterval(() => {
      const l = (ends.current - Date.now()) / 1000;
      setLeft(Math.max(0, l));
      if (l <= 0) setPhase("over");
    }, 250);
    return () => clearInterval(t);
  }, [phase]);
  useEffect(() => {
    if (phase !== "over" || !daily) return;
    update((x) => (x.sheet[today] ? x : { ...x, sheet: { ...x.sheet, [today]: { found: [...found], total: s.squad.length, hint } } }));
    // Once, when the whistle goes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const type = (text: string) => {
    const hits = named(text, s.squad, found);
    if (!hits.length) return setQ(text);
    const next = new Set([...found, ...hits.map((v) => v.key)]);
    setFound(next);
    setQ("");
    if (next.size === s.squad.length) setPhase("over");
  };
  const begin = (next?: string) => {
    if (next) setSeed(next);
    setFound(new Set());
    setHint(false);
    setQ("");
    setLeft(SHEET_SECONDS);
    setPhase(next ? "ready" : "on");
    ends.current = Date.now() + SHEET_SECONDS * 1000;
  };
  const lines = SPORT.lines.map((l) => ({ l, men: s.squad.filter((v) => lineOfPos(v.pos[0]!) === l).sort((x, y) => y.rating - x.rating) })).filter((x) => x.men.length);

  return (
    <Shell title={a("sheet.name")} onBack={onBack} right={<span className="shrink-0 text-[13px] text-ash">{daily ? dayLabel(today, lang) : a("free")}</span>}>
      <p className={`${css.huge} text-[36px]`}>{side(s.id)}</p>
      {phase === "ready" ? (
        <div className="mt-3 flex flex-col gap-3">
          <p className="text-[15px] leading-snug text-ash-2">{a("sheet.how")}</p>
          <Button onClick={() => begin()} className={css.action} data-sheet-go>
            {a("start")} · {clock(SHEET_SECONDS)}
          </Button>
          <p className="text-[13px] leading-snug text-ash">{a("sheet.ours")}</p>
        </div>
      ) : (
        <>
          <div className="my-2 flex items-baseline justify-between">
            <span className={`${css.num} text-[26px]`} role="status">
              {a("sheet.found", { n: found.size, max: s.squad.length })}
            </span>
            {phase === "on" && <span className={`${css.num} text-[26px] ${left < 30 ? css.lose : ""}`}>{clock(left)}</span>}
          </div>
          {phase === "on" ? (
            <div className="mb-3 flex flex-col gap-2">
              <Countdown left={left} total={SHEET_SECONDS} />
              <input ref={input} value={q} onChange={(e) => type(e.target.value)} aria-label={a("sheet.type")} placeholder={a("sheet.type")} autoComplete="off" autoCorrect="off" autoCapitalize="words" spellCheck={false} className={css.input} data-sheet-input />
              <div className="flex justify-between">
                <button type="button" className={css.link} onClick={() => setHint(true)} disabled={hint}>
                  {hint ? "" : a("sheet.hint")}
                </button>
                <button type="button" className={css.quiet} onClick={() => setPhase("over")}>
                  {a("sheet.stop")}
                </button>
              </div>
            </div>
          ) : (
            <div className="mb-4 grid grid-cols-2 gap-2 animate-pop">
              <Button onClick={() => begin(newSeed())} className="h-[54px]! px-2! text-[20px]!">
                {a("next")}
              </Button>
              <ShareButton text={() => a("sheet.share", { side: side(s.id), n: found.size, max: s.squad.length, hint: hint ? " 💡" : "" })} />
            </div>
          )}
          <div className="flex flex-col gap-4">
            {lines.map(({ l, men }) => (
              <section key={l}>
                <h2 className="mb-1.5 text-[13.5px] text-ash-2">{line(l)}</h2>
                <ul className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                  {men.map((v) => {
                    const on = found.has(v.key);
                    return (
                      <li key={v.key}>
                        <button type="button" disabled={phase === "on"} onClick={() => onPerson(v.person)} className={`flex min-h-11 w-full items-center gap-2 px-2.5 py-1 text-left ${css.cell} ${on ? css.hero : ""}`}>
                          <span className="w-7 shrink-0 text-[12px] font-semibold text-ash-2">{pos(v.pos[0]!)}</span>
                          <span className={`${css.display} min-w-0 text-[16px] leading-[1.05] [overflow-wrap:anywhere] ${on ? "" : phase === "over" ? css.lose : "text-ash-2"}`}>{on || phase === "over" ? v.name : hint ? initials(v.name) : "…"}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
        </>
      )}
    </Shell>
  );
}
