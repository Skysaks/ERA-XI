"use client";

import { useMemo, useState } from "react";
import { freshSeed } from "@/engine";
import { MYSTERY_TRIES, careerClues, judge, mysteryPlayer, type Verdict } from "@/games/mystery";
import { countryOf, getPerson, hasPerson } from "@/games/world";
import type { GamesStore } from "@/games/store";
import type { GameKey } from "@/games/i18n";
import { Button } from "../ui";
import { PersonSearch, ShareButton, Shell, SideRow, dayLabel, useExtra } from "./kit";

type Tone = "yes" | "near" | "no";

export function Mystery({ onBack, store, update, today, onAlmanac }: { onBack: () => void; store: GamesStore; update: (fn: (s: GamesStore) => GamesStore) => void; today: string; onAlmanac: (id: string) => void }) {
  const { g, t, lang, country } = useExtra();
  const saved = store.mystery[today];
  const [seed, setSeed] = useState(() => (saved?.over ? freshSeed() : `day-${today}`));
  const daily = seed === `day-${today}`;
  const target = useMemo(() => mysteryPlayer(seed), [seed]);
  const clues = useMemo(() => careerClues(target), [target]);
  const [guesses, setGuesses] = useState<string[]>(() => (daily && saved ? saved.guesses.filter(hasPerson) : []));
  const [gaveUp, setGaveUp] = useState(false);

  const won = guesses.includes(target.id);
  const over = won || gaveUp || guesses.length >= MYSTERY_TRIES;
  const shown = over ? clues.length : guesses.length;
  const verdicts = guesses.map((id) => judge(getPerson(id), target));
  const persist = (list: string[], end: boolean) => {
    if (daily) update((s) => ({ ...s, mystery: { ...s.mystery, [today]: { guesses: list, won: list.includes(target.id), over: end } } }));
  };
  const guess = (id: string) => {
    const next = [...guesses, id];
    setGuesses(next);
    persist(next, id === target.id || next.length >= MYSTERY_TRIES);
  };
  const code = countryOf(target);

  return (
    <Shell title={g("mystery.name")} onBack={onBack} right={<span className="shrink-0 text-[12.5px] text-ash">{daily ? dayLabel(today, lang) : g("random")}</span>}>
      {over ? (
        <section className="mb-4 rounded-[14px] bg-pitch px-4 py-4 animate-pop">
          <p className="text-[13px] text-ash-2">{won ? g("mystery.won", { n: guesses.length }) : g("mystery.lost")}</p>
          <button type="button" onClick={() => onAlmanac(target.id)} className="text-left font-display text-[38px] font-extrabold uppercase leading-[0.95] hover:text-volt">
            {target.name}
          </button>
          <p className="mt-1 text-[13px] text-ash-2">
            {t(`pos.${target.position}`)}
            {code && ` · ${country(code)}`} · {target.peak}
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Button
              onClick={() => {
                setSeed(freshSeed());
                setGuesses([]);
                setGaveUp(false);
              }}
              className="h-[54px] px-2 text-[20px]"
            >
              {g("random")}
            </Button>
            <ShareButton
              text={() =>
                `${g("mystery.share", { day: daily ? dayLabel(today, lang) : "", n: won ? guesses.length : "–", max: MYSTERY_TRIES })}\n${verdicts
                  .map((v) => cells(v).map((c) => (c.tone === "yes" ? "🟩" : c.tone === "near" ? "🟨" : "⬛")).join(""))
                  .join("\n")}`
              }
            />
          </div>
        </section>
      ) : (
        <section className="mb-4 flex flex-col gap-2">
          <div className="flex items-center justify-between text-[13.5px] text-ash-2">
            <span className="tnum">{g("mystery.try", { n: guesses.length + 1, max: MYSTERY_TRIES })}</span>
            {guesses.length > 0 && (
              <button
                type="button"
                className="min-h-11 pl-3 hover:text-chalk"
                onClick={() => {
                  setGaveUp(true);
                  persist(guesses, true);
                }}
              >
                {g("mystery.giveUp")}
              </button>
            )}
          </div>
          <PersonSearch key={seed} onPick={(p) => guess(p.id)} exclude={new Set(guesses)} />
        </section>
      )}

      {verdicts.length > 0 && (
        <ol className="mb-4 flex flex-col gap-2">
          {[...verdicts].reverse().map((v) => (
            <li key={v.id} className="rounded-[12px] border border-line bg-ink-2 p-2.5 animate-rise">
              <p className="mb-1.5 font-display text-[18px] font-bold leading-none">{getPerson(v.id).name}</p>
              <div className="grid grid-cols-5 gap-1">
                {cells(v).map((c) => (
                  <span key={c.key} className={`flex min-h-[46px] min-w-0 flex-col items-center justify-center rounded-[8px] px-0.5 text-center ${c.tone === "yes" ? "bg-volt text-ink" : c.tone === "near" ? "bg-chalk/25 text-chalk" : "bg-chalk/[0.06] text-ash-2"}`}>
                    <span className="max-w-full truncate text-[10.5px] opacity-80">{g(c.key)}</span>
                    <span className="max-w-full text-[11.5px] font-semibold leading-[1.1]">{g(c.value)}</span>
                  </span>
                ))}
              </div>
            </li>
          ))}
        </ol>
      )}

      <section className="flex flex-col gap-2">
        <h2 className="text-[14px] text-ash-2">{g("mystery.sides", { n: clues.length })}</h2>
        {clues.map((id, i) =>
          i < shown ? (
            <div key={id} className="animate-rise">
              <SideRow eraId={id} />
            </div>
          ) : (
            <div key={id} className="flex min-h-[52px] items-center gap-3 rounded-[12px] border border-dashed border-chalk/15 px-3 text-[14px] text-ash">
              <span className="h-8 w-[3px] rounded-full bg-chalk/15" aria-hidden />
              {g("mystery.hidden")}
            </div>
          ),
        )}
      </section>
    </Shell>
  );
}

function cells(v: Verdict): { key: GameKey; value: GameKey; tone: Tone }[] {
  return [
    { key: "mystery.country", value: v.country === "yes" ? "mystery.v.yes" : "mystery.v.no", tone: v.country },
    { key: "mystery.position", value: v.position === "yes" ? "mystery.v.yes" : v.position === "near" ? "mystery.v.line" : "mystery.v.no", tone: v.position },
    { key: "mystery.period", value: v.period === "yes" ? "mystery.v.overlap" : v.period === "before" ? "mystery.v.before" : "mystery.v.after", tone: v.period === "yes" ? "yes" : "no" },
    { key: "mystery.team", value: v.team === "yes" ? "mystery.v.mates" : v.team === "near" ? "mystery.v.shirt" : "mystery.v.no", tone: v.team },
    { key: "mystery.rating", value: v.rating === "equal" ? "mystery.v.equal" : v.rating === "higher" ? "mystery.v.higher" : "mystery.v.lower", tone: v.rating === "equal" ? "yes" : "no" },
  ];
}
