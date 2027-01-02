"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { factOf, newSeed } from "../facts";
import { QUIZ_LENGTH, QUIZ_SECONDS, makeQuiz, quizPoints, type Question } from "../quiz";
import { Switch } from "./Live";
import { Countdown, useStage } from "./parts";
import { Button, ShareButton, Shell, css, dayLabel, useArena, type ArenaProps } from "./kit";

export function QuizScreen({ onBack, store, update, today }: ArenaProps) {
  const { a, lang, side, country } = useArena();
  const saved = store.quiz[today];
  const [seed, setSeed] = useState(() => (saved ? newSeed() : `day-${today}`));
  const daily = seed === `day-${today}`;
  const quiz = useMemo(() => makeQuiz(seed), [seed]);
  const [at, setAt] = useState(-1);
  const [timed, setTimed] = useState(true);
  const [left, setLeft] = useState(QUIZ_SECONDS);
  const [picked, setPicked] = useState<number | null>(null);
  const [marks, setMarks] = useState<{ right: boolean; points: number }[]>([]);
  const ends = useRef(0);
  const q = quiz[at];
  const over = at >= quiz.length;
  const points = marks.reduce((s, m) => s + m.points, 0);

  const answer = (i: number) => {
    if (!q || picked !== null) return;
    const right = i === q.answer;
    setPicked(i);
    setMarks((m) => [...m, { right, points: timed ? quizPoints(right, (ends.current - Date.now()) / 1000) : right ? 100 : 0 }]);
  };
  const latest = useRef(answer);
  latest.current = answer;
  useEffect(() => {
    if (!q) return;
    setPicked(null);
    setLeft(QUIZ_SECONDS);
    ends.current = Date.now() + QUIZ_SECONDS * 1000;
    if (!timed) return;
    const t = setInterval(() => {
      const l = (ends.current - Date.now()) / 1000;
      setLeft(Math.max(0, l));
      if (l <= 0) {
        clearInterval(t);
        latest.current(-1);
      }
    }, 100);
    return () => clearInterval(t);
  }, [q, timed]);
  useStage(String(at));
  // 1 to 4 on a keyboard, like the cards of the draft.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const i = Number(e.key) - 1;
      if (q && i >= 0 && i < q.options.length && !e.metaKey && !e.ctrlKey && !e.altKey) latest.current(i);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [q]);
  const next = () => {
    if (at + 1 === quiz.length) {
      const total = points;
      update((s) => ({ ...s, quizBest: Math.max(s.quizBest, total), quiz: daily && !s.quiz[today] ? { ...s.quiz, [today]: { points: total, marks: marks.map((m) => m.right) } } : s.quiz }));
    }
    setAt(at + 1);
  };
  const name = (id: string) => factOf(id)!.name;
  const ask = (x: Question) => {
    switch (x.kind) {
      case "intruder":
        return a("quiz.intruder", { side: side(x.side) });
      case "mate":
        return a("quiz.mate", { who: name(x.who) });
      case "nat":
        return a("quiz.nat", { who: name(x.who) });
      case "side":
        return a("quiz.side", { a: name(x.who[0]!), b: name(x.who[1]!), c: name(x.who[2]!) });
      default:
        return a(`quiz.${x.kind}`);
    }
  };
  const option = (x: Question, o: string) => (x.kind === "side" ? side(o) : x.kind === "nat" ? country(o) : name(o));
  /** The figure behind the answer, once it is out. */
  const proof = (x: Question, o: string) => (x.kind === "higher" ? factOf(o)!.peak : x.kind === "first" ? factOf(o)!.from : null);

  return (
    <Shell title={a("quiz.name")} onBack={onBack} right={<span className="shrink-0 text-[13px] text-ash">{daily ? dayLabel(today, lang) : a("free")}</span>}>
      {at < 0 ? (
        <div className="flex flex-col gap-3">
          <p className="text-[15px] text-ash-2">{a("quiz.tag")}</p>
          <Switch on={timed} set={setTimed} label={a("quiz.clock")} />
          {!timed && <p className="text-[13.5px] text-ash">{a("quiz.noClock")}</p>}
          <Button onClick={() => setAt(0)} className={css.action} data-quiz-go>
            {a("start")}
          </Button>
        </div>
      ) : over ? (
        <section className="flex flex-col gap-3 animate-pop">
          <p className={`${css.num} text-[64px]`}>{points}</p>
          <p className="text-[16px]">{a("quiz.result", { n: marks.filter((m) => m.right).length, max: quiz.length })}</p>
          <p aria-hidden className="text-[22px] tracking-[0.12em]">{marks.map((m) => (m.right ? "🟩" : "⬛")).join("")}</p>
          <div className="grid grid-cols-2 gap-2">
            <Button
              onClick={() => {
                setSeed(newSeed());
                setMarks([]);
                setPicked(null);
                setAt(0);
              }}
              className="h-[54px]! px-2! text-[20px]!"
            >
              {a("again")}
            </Button>
            <ShareButton text={() => `${a("quiz.share", { day: daily ? dayLabel(today, lang) : a("free"), p: points })}\n${marks.map((m) => (m.right ? "🟩" : "⬛")).join("")}`} />
          </div>
        </section>
      ) : q ? (
        <section key={at} className="flex flex-1 flex-col gap-3 animate-rise">
          <div className="flex justify-between text-[13.5px] text-ash-2">
            <span>{a("quiz.n", { n: at + 1, max: QUIZ_LENGTH })}</span>
            <span className="tnum">{a("points", { n: points })}</span>
          </div>
          {timed && <Countdown left={picked === null ? left : 0} total={QUIZ_SECONDS} />}
          <h2 className={`${css.display} text-[25px] leading-[1.1]`}>{ask(q)}</h2>
          <div className="flex flex-col gap-2">
            {q.options.map((o, i) => {
              const state = picked === null ? "" : i === q.answer ? css.good : i === picked ? css.bad : "opacity-55";
              return (
                <button key={o} type="button" data-option={i} data-right={i === q.answer || undefined} disabled={picked !== null} onClick={() => answer(i)} className={`${css.row} min-h-[60px] justify-between ${picked === null ? "hover:border-chalk/40" : ""} ${state}`}>
                  <span className={`${css.display} text-[20px] leading-tight`}>{option(q, o)}</span>
                  {picked !== null && proof(q, o) !== null && <span className={`${css.num} text-[20px]`}>{proof(q, o)}</span>}
                </button>
              );
            })}
          </div>
          <div role="status" className="min-h-6 text-[15px]">
            {picked !== null && (picked === q.answer ? `${a("quiz.right")}, +${marks.at(-1)!.points}` : a("quiz.wrong", { who: option(q, q.options[q.answer]!) }))}
          </div>
          {picked !== null && (
            <Button onClick={next} className={css.action} autoFocus data-quiz-next>
              {a("next")}
            </Button>
          )}
        </section>
      ) : null}
    </Shell>
  );
}
