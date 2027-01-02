"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import type { FormationId, PlayerEra } from "@/types";
import { DATA_STATS } from "@/data";
import { dailyKey } from "@/engine";
import type { GameKey } from "@/games/i18n";
import { loadGames, saveGames, streak, type GamesStore } from "@/games/store";
import { DECADES } from "@/games/dynasty";
import { allPersons, warmPersons } from "@/games/world";
import { inSlices, whenIdle } from "@/shell/slices";
import { isArena, type ArenaGame, type ArenaScreen } from "@/arena/games";
import { Arena, arenaDay, arenaNote, useArenaStore, warmArena } from "@/arena/ui";
import { arenaText, type ArenaKey } from "@/arena/i18n";
import { useDialog } from "@/shell/a11y";
import { Almanac } from "./Almanac";
import { Clash } from "./Clash";
import { Cup } from "./Cup";
import { Double } from "./Double";
import { Dynasty } from "./Dynasty";
import { Mystery } from "./Mystery";
import { Thread } from "./Thread";
import { ShareButton, Shell, dayLabel, useExtra, type ExtraScreen } from "./kit";

export type { ExtraScreen } from "./kit";

export interface ExtraTimeProps {
  screen: ExtraScreen;
  go: (s: ExtraScreen) => void;
  /** One step back: a page inside the hub returns where it came from, the hub returns Home. */
  onBack: () => void;
  /** The last finished XI, if there is one on this device. */
  mine: { formation: FormationId; lineup: PlayerEra[] } | null;
  /** Links of the finished runs kept on this device, newest first: what the double learns from. */
  runs: readonly string[];
  formation: FormationId;
  onPlayToken: (token: string) => void;
  /** Starts a round of a league between friends. */
  onRound: (leagueId: string, round: number) => void;
  leagueUrl: (code: string) => string;
}

/** EXTRA TIME — everything there is to play once the draft is done. Its own chunk. */
export function ExtraTime({ screen, go, onBack, mine, runs, formation, onPlayToken, onRound, leagueUrl }: ExtraTimeProps) {
  const [store, setStore] = useState<GamesStore>(loadGames);
  const update = useCallback((fn: (s: GamesStore) => GamesStore) => {
    setStore((prev) => {
      const next = fn(prev);
      saveGames(next);
      return next;
    });
  }, []);
  const [arena, setArena] = useArenaStore();
  const today = dailyKey(new Date());
  const common = { onBack, store, update };
  // A player looked up from a game opens over it: the game is still there underneath.
  const [peek, setPeek] = useState<Extract<ExtraScreen, { id: "almanac" }>[]>([]);
  const top = peek.at(-1);
  if (isArena(screen.id))
    return (
      <>
      <div inert={Boolean(top)}>
      <Arena
        screen={screen as ArenaScreen}
        onBack={onBack}
        store={arena}
        update={setArena}
        today={today}
        mine={mine}
        runs={runs}
        onPerson={(person) => setPeek([{ id: "almanac", person }])}
        onLive={(a, b) => go({ id: "live", a, b })}
        onRound={onRound}
        leagueUrl={leagueUrl}
      />
      </div>
      {top && (
        <Peek onClose={() => setPeek([])}>
          <Almanac onBack={() => setPeek((p) => p.slice(0, -1))} person={top.person} era={top.era} go={(s) => (s.id === "almanac" ? setPeek((p) => [...p, s as typeof top]) : (setPeek([]), go(s)))} />
        </Peek>
      )}
      </>
    );
  switch (screen.id) {
    case "thread":
      return <Thread {...common} today={today} />;
    case "mystery":
      return <Mystery {...common} today={today} onAlmanac={(person) => go({ id: "almanac", person })} />;
    case "dynasty":
      return <Dynasty {...common} />;
    case "double":
      return <Double tokens={runs} formation={formation} onBack={onBack} onPlay={onPlayToken} />;
    case "cup":
      return <Cup {...common} mine={mine} />;
    case "clash":
      return <Clash onBack={onBack} mine={mine} a={screen.a} b={screen.b} onLive={(a, b) => go({ id: "live", a, b })} />;
    case "almanac":
      return <Almanac onBack={onBack} go={go} person={screen.person} era={screen.era} />;
    case "hub":
      return <Hub store={store} arena={arena} today={today} go={go} onBack={onBack} />;
  }
  return null;
}

function Peek({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  const { g } = useExtra();
  const box = useRef<HTMLDivElement>(null);
  useDialog(box, true, onClose);
  return (
    <div ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-label={g("almanac.name")} className="fixed inset-0 z-40 overflow-y-auto overscroll-contain bg-ink outline-none animate-fade">
      {children}
    </div>
  );
}

type Row = { id: "dynasty" | "double" | "cup" | "clash" | "almanac" | ArenaGame; name: string; tag: ReactNode; note?: string };

function Hub({ store, arena, today, go, onBack }: { store: GamesStore; arena: ReturnType<typeof useArenaStore>[0]; today: string; go: (s: ExtraScreen) => void; onBack: () => void }) {
  const { g, t, lang } = useExtra();
  const a = (key: ArenaKey, params?: Record<string, string | number>) => arenaText(lang, key, params);
  const th = store.thread[today];
  const my = store.mystery[today];
  const dyn = store.dynasty;
  const running = dyn.current && !dyn.current.over ? dyn.current : null;
  const decade = running ? DECADES[running.decade]! : null;

  const daily: { id: "thread" | "mystery" | ArenaGame; name: string; tag: string; result: string | null; days: number; line: string }[] = [
    ...arenaDay(arena, today, a).map((d) => ({ id: d.id, name: a(`${d.id}.name` as ArenaKey), tag: a(`${d.id}.tag` as ArenaKey), result: d.result, days: streak(d.played, today), line: d.line })),
    { id: "thread", name: g("thread.name"), tag: g("thread.tag"), result: th ? `${g("thread.links", { n: th.links })} · ${g("thread.par", { n: th.par })}` : null, days: streak((d) => Boolean(store.thread[d]), today), line: th ? `${g("thread.name")} ${th.links}/${th.par}` : "" },
    { id: "mystery", name: g("mystery.name"), tag: g("mystery.tag"), result: my?.over ? (my.won ? g("mystery.won", { n: my.guesses.length }) : g("hub.done")) : null, days: streak((d) => Boolean(store.mystery[d]?.over), today), line: my ? `${g("mystery.name")} ${my.won ? my.guesses.length : "–"}/6` : "" },
  ];
  const done = daily.filter((d) => d.result !== null);
  const row = (id: ArenaGame): Row => ({ id, name: a(`${id}.name` as ArenaKey), tag: a(`${id}.tag` as ArenaKey), note: arenaNote(id, arena, a) });
  const old = (id: "dynasty" | "double" | "cup" | "clash", note?: string): Row => ({ id, name: g(`${id}.name` as GameKey), tag: g(`${id}.tag` as GameKey), note });
  const sections: { title: string; rows: Row[] }[] = [
    {
      title: a("big"),
      rows: [
        row("live"),
        row("auction"),
        row("window"),
        old("dynasty", running ? g("dynasty.resume", { decade: t(`bucket.${decade}`) }) : dyn.best ? g("hub.best", { n: dyn.best }) : undefined),
        old("cup", store.cup.best >= 0 ? g(`cup.out${store.cup.best}` as GameKey) : undefined),
      ],
    },
    { title: a("friends"), rows: [row("league")] },
    { title: a("explore"), rows: [row("scout"), old("clash"), old("double"), { id: "almanac", name: g("almanac.name"), tag: <AlmanacTag /> }] },
  ];
  return (
    <Shell title={g("hub.title")} onBack={onBack} wide>
      <div className="mb-2 flex items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-[22px] font-bold leading-tight">{a("today")}</h2>
          <p className="text-[13px] text-ash-2">{done.length ? a("today.count", { n: done.length, max: daily.length }) : a("today.sub")}</p>
        </div>
        {done.length > 1 && <ShareButton className="h-11! shrink-0 px-3! text-[16px]!" label={a("today.share")} text={() => [`${g("hub.title")}, ${dayLabel(today, lang)}`, ...done.map((d) => d.line)].join("\n")} />}
      </div>
      <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
        {daily.map((d) => (
          <Daily key={d.id} id={d.id} name={d.name} tag={d.tag} done={d.result} streak={d.days} onClick={() => go({ id: d.id } as ExtraScreen)} />
        ))}
      </div>
      {sections.map(({ title, rows }) => (
        <section key={title}>
          <h2 className="mb-1 mt-7 font-display text-[22px] font-bold">{title}</h2>
          <ul className="grid sm:grid-cols-2 sm:gap-x-8">
            {rows.map(({ id, name, tag, note }) => (
              <li key={id} className="border-b border-line">
                <button type="button" data-extra={id} onClick={() => go({ id } as ExtraScreen)} className="group flex min-h-[84px] w-full items-center gap-3 py-3 text-left">
                  <span className="min-w-0 flex-1">
                    <span className="block font-display text-[27px] font-extrabold uppercase leading-none tracking-[0.01em] group-hover:text-volt">{name}</span>
                    <span className="mt-1 block text-[13.5px] leading-snug text-ash-2">{tag}</span>
                  </span>
                  {note && <span className="max-w-[38%] shrink-0 text-right text-[12.5px] leading-tight text-chalk">{note}</span>}
                  <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden className="shrink-0 text-ash group-hover:text-volt">
                    <path d="m7.5 4 6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </Shell>
  );
}

function AlmanacTag() {
  const { g, lang } = useExtra();
  // The exact count of persons needs every squad read: done behind the screen, a slice at a time, for the games to open at once.
  const [people, setPeople] = useState<number>(DATA_STATS.players);
  useEffect(() => inSlices(warmPersons(), () => (setPeople(allPersons().length), whenIdle(warmArena()))), []);
  return <>{g("almanac.tag", { p: people.toLocaleString(lang), e: DATA_STATS.eras })}</>;
}

function Daily({ id, name, tag, done, streak: days, onClick }: { id: string; name: string; tag: string; done: string | null; streak: number; onClick: () => void }) {
  const { g } = useExtra();
  return (
    <button type="button" data-extra={id} onClick={onClick} className={`flex min-h-[128px] min-w-0 flex-col rounded-[14px] px-3.5 py-3 text-left transition-colors ${done ? "border border-pitch-line" : "bg-pitch hover:bg-pitch-line/70"}`}>
      <span className="font-display text-[19px] font-extrabold uppercase leading-[0.95] min-[360px]:text-[24px] min-[420px]:text-[28px]">{name}</span>
      {!done && <span className="mt-1.5 text-[12.5px] leading-snug text-ash-2 min-[420px]:text-[13.5px]">{tag}</span>}
      <span className="mt-auto flex w-full flex-wrap items-end justify-between gap-x-2 pt-2 text-[13px]">
        <span className={done ? "font-semibold text-volt" : "font-semibold text-chalk"}>{done ?? g("play")}</span>
        {days > 1 && <span className="text-ash-2 tnum">{g("hub.streak", { n: days })}</span>}
      </span>
    </button>
  );
}
