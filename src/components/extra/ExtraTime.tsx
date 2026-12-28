"use client";

import { useCallback, useState } from "react";
import type { FormationId, PlayerEra } from "@/types";
import { DATA_STATS } from "@/data";
import { dailyKey } from "@/engine";
import type { GameKey } from "@/games/i18n";
import { loadGames, saveGames, streak, type GamesStore } from "@/games/store";
import { DECADES } from "@/games/dynasty";
import { allPersons } from "@/games/world";
import { Almanac } from "./Almanac";
import { Clash } from "./Clash";
import { Cup } from "./Cup";
import { Double } from "./Double";
import { Dynasty } from "./Dynasty";
import { Mystery } from "./Mystery";
import { Thread } from "./Thread";
import { Shell, useExtra, type ExtraScreen } from "./kit";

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
}

/** EXTRA TIME — everything there is to play once the draft is done. Its own chunk. */
export function ExtraTime({ screen, go, onBack, mine, runs, formation, onPlayToken }: ExtraTimeProps) {
  const [store, setStore] = useState<GamesStore>(loadGames);
  const update = useCallback((fn: (s: GamesStore) => GamesStore) => {
    setStore((prev) => {
      const next = fn(prev);
      saveGames(next);
      return next;
    });
  }, []);
  const today = dailyKey(new Date());
  const common = { onBack, store, update };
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
      return <Clash onBack={onBack} mine={mine} a={screen.a} b={screen.b} />;
    case "almanac":
      return <Almanac onBack={onBack} go={go} person={screen.person} era={screen.era} />;
    case "hub":
      return <Hub store={store} today={today} go={go} onBack={onBack} />;
  }
}

function Hub({ store, today, go, onBack }: { store: GamesStore; today: string; go: (s: ExtraScreen) => void; onBack: () => void }) {
  const { g, t } = useExtra();
  const th = store.thread[today];
  const my = store.mystery[today];
  const threads = streak((d) => Boolean(store.thread[d]), today);
  const mysteries = streak((d) => Boolean(store.mystery[d]?.over), today);
  const dyn = store.dynasty;
  const running = dyn.current && !dyn.current.over ? dyn.current : null;
  const decade = running ? DECADES[running.decade]! : null;
  const more: { id: "dynasty" | "double" | "cup" | "clash" | "almanac"; note?: string }[] = [
    { id: "dynasty", note: running ? g("dynasty.resume", { decade: t(`bucket.${decade}`) }) : dyn.best ? g("hub.best", { n: dyn.best }) : undefined },
    { id: "double" },
    { id: "cup", note: store.cup.best >= 0 ? g(`cup.out${store.cup.best}` as GameKey) : undefined },
    { id: "clash" },
    { id: "almanac" },
  ];
  return (
    <Shell title={g("hub.title")} onBack={onBack} wide>
      <p className="mb-5 text-[15px] text-ash-2">{g("hub.sub")}</p>
      <h2 className="mb-2 font-display text-[22px] font-bold">{g("hub.daily")}</h2>
      <div className="grid gap-2 sm:grid-cols-2">
        <Daily name={g("thread.name")} tag={g("thread.tag")} done={th ? `${g("thread.links", { n: th.links })} · ${g("thread.par", { n: th.par })}` : null} streak={threads} onClick={() => go({ id: "thread" })} />
        <Daily name={g("mystery.name")} tag={g("mystery.tag")} done={my?.over ? (my.won ? g("mystery.won", { n: my.guesses.length }) : g("hub.done")) : null} streak={mysteries} onClick={() => go({ id: "mystery" })} />
      </div>
      <h2 className="mb-1 mt-7 font-display text-[22px] font-bold">{g("hub.modes")}</h2>
      <ul className="grid sm:grid-cols-2 sm:gap-x-8">
        {more.map(({ id, note }) => (
          <li key={id} className="border-b border-line">
            <button type="button" data-extra={id} onClick={() => go({ id })} className="group flex min-h-[84px] w-full items-center gap-3 py-3 text-left">
              <span className="min-w-0 flex-1">
                <span className="block font-display text-[27px] font-extrabold uppercase leading-none tracking-[0.01em] group-hover:text-volt">{g(`${id}.name` as GameKey)}</span>
                <span className="mt-1 block text-[13.5px] leading-snug text-ash-2">{id === "almanac" ? <AlmanacTag /> : g(`${id}.tag` as GameKey)}</span>
              </span>
              {note && <span className="max-w-[38%] shrink-0 text-right text-[12.5px] leading-tight text-chalk">{note}</span>}
              <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden className="shrink-0 text-ash group-hover:text-volt">
                <path d="m7.5 4 6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          </li>
        ))}
      </ul>
    </Shell>
  );
}

function AlmanacTag() {
  const { g, lang } = useExtra();
  return <>{g("almanac.tag", { p: allPersons().length.toLocaleString(lang), e: DATA_STATS.eras })}</>;
}

function Daily({ name, tag, done, streak: days, onClick }: { name: string; tag: string; done: string | null; streak: number; onClick: () => void }) {
  const { g } = useExtra();
  return (
    <button type="button" onClick={onClick} className={`flex min-h-[132px] flex-col rounded-[14px] px-4 py-3.5 text-left transition-colors ${done ? "border border-pitch-line" : "bg-pitch hover:bg-pitch-line/70"}`}>
      <span className="font-display text-[30px] font-extrabold uppercase leading-none">{name}</span>
      <span className="mt-1.5 text-[13.5px] leading-snug text-ash-2">{tag}</span>
      <span className="mt-auto flex w-full items-end justify-between pt-3 text-[13px]">
        <span className={done ? "font-semibold text-volt" : "font-semibold text-chalk"}>{done ?? g("play")}</span>
        {days > 1 && <span className="text-ash-2 tnum">{g("hub.streak", { n: days })}</span>}
      </span>
    </button>
  );
}
