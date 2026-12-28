"use client";

import { useMemo, useState } from "react";
import { ALL_FORMATION_IDS, freshSeed, getFormation } from "@/engine";
import { getPlayerEra } from "@/data";
import { DECADES, SIGNINGS, TARGETS, bestMove, bestShape, decide, dynastyRatings, dynastyTotal, founders, found, memberPlayer, nextDecade, playDecade, reshape, windowOffer, type Dynasty as D } from "@/games/dynasty";
import { eraSide } from "@/games/match";
import type { GamesStore } from "@/games/store";
import { Pitch } from "../Pitch";
import { Button, Stat } from "../ui";
import { ShareButton, Shell, SideRow, useExtra } from "./kit";

export function Dynasty({ onBack, store, update }: { onBack: () => void; store: GamesStore; update: (fn: (s: GamesStore) => GamesStore) => void }) {
  const { g, t, side } = useExtra();
  const [seed, setSeed] = useState(freshSeed);
  const d = store.dynasty.current;

  const set = (next: D | null) =>
    update((s) => ({
      ...s,
      dynasty: {
        current: next,
        best: next ? Math.max(s.dynasty.best, dynastyTotal(next)) : s.dynasty.best,
        complete: s.dynasty.complete + (next?.over === "complete" && s.dynasty.current?.over !== "complete" ? 1 : 0),
      },
    }));

  if (!d) {
    return (
      <Shell title={g("dynasty.name")} onBack={onBack}>
        <p className="mb-5 max-w-[52ch] text-[14.5px] leading-relaxed text-ash-2">{g("dynasty.rules")}</p>
        <h2 className="mb-2 font-display text-[22px] font-bold">{g("dynasty.found")}</h2>
        <div className="flex flex-col gap-2">
          {founders(seed).map((id) => (
            <SideRow
              key={id}
              eraId={id}
              big
              sub={eraSide(id).lineup.slice().sort((a, b) => b.overall - a.overall).slice(0, 3).map((p) => p.shortName).join(", ")}
              right={<span className="font-display text-[26px] font-bold tnum">{eraSide(id).ratings.overall}</span>}
              onClick={() => set(found(seed, id))}
            />
          ))}
        </div>
        <button type="button" onClick={() => setSeed(freshSeed())} className="mt-2 min-h-11 self-start text-[14px] text-ash-2 hover:text-chalk">
          {g("random")}
        </button>
      </Shell>
    );
  }
  return <Reign key={d.seed} d={d} set={set} onBack={onBack} t={t} g={g} side={side} />;
}

function Reign({ d, set, onBack, t, g, side }: { d: D; set: (d: D | null) => void; onBack: () => void } & Pick<ReturnType<typeof useExtra>, "t" | "g" | "side">) {
  const [shapes, setShapes] = useState(false);
  const r = useMemo(() => dynastyRatings(d), [d]);
  const players = d.xi.map(memberPlayer);
  const played = d.seasons.length > d.decade;
  const last = d.seasons.at(-1);
  const selling = !played && d.window < SIGNINGS;

  return (
    <Shell title={g("dynasty.name")} onBack={onBack} wide>
      <Timeline d={d} />
      {d.over && (
        <section className="mb-4 rounded-[14px] bg-pitch px-4 py-4 animate-pop">
          <p className={`font-display text-[40px] font-extrabold uppercase leading-[0.95] ${d.over === "complete" ? "text-volt" : "text-loss"}`}>{g(d.over === "complete" ? "dynasty.complete" : "dynasty.sacked")}</p>
          <p className="mt-1 text-[14px] text-ash-2">{g("dynasty.total", { n: dynastyTotal(d), d: d.seasons.length })}</p>
          <div className="mt-3 grid max-w-[480px] grid-cols-2 gap-2">
            <Button onClick={() => set(null)} className="h-[54px] whitespace-nowrap px-2 text-[18px]">
              {g("dynasty.new")}
            </Button>
            <ShareButton text={() => g("dynasty.share", { side: side(d.founder!), line: d.seasons.map((s) => `${s.met ? "🟩" : "🟥"}${s.points}`).join(" "), n: dynastyTotal(d) })} />
          </div>
        </section>
      )}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-8">
        <section className="flex flex-col gap-3 lg:order-2">
          {selling ? (
            <Window d={d} set={set} />
          ) : played && last ? (
            !d.over && (
              <div className="rounded-[14px] border border-line bg-ink-2 p-4 animate-rise">
                <p className={`font-display text-[22px] font-bold ${last.met ? "text-volt" : "text-loss"}`}>{g(last.met ? "dynasty.met" : "dynasty.missed")}</p>
                <p className="mt-1 flex items-baseline gap-2">
                  <span className="font-display text-[64px] font-extrabold leading-[0.85] tnum">{last.points}</span>
                  <span className="text-[14px] text-ash-2 tnum">
                    / {last.target} · {last.w}-{last.d}-{last.l}
                  </span>
                </p>
                {!last.met && <p className="mt-2 text-[13.5px] text-ash-2">{g("dynasty.warning")}</p>}
                <Button onClick={() => set(nextDecade(d))} className="mt-4 w-full">
                  {g("dynasty.next")}
                </Button>
              </div>
            )
          ) : (
            <Button onClick={() => set(playDecade(d))} className="h-[64px] w-full flex-col gap-0 text-[26px] leading-none">
              {g("dynasty.play")}
              <span className="mt-1 font-sans text-[12.5px] font-semibold normal-case tracking-normal text-ink/70">{g("dynasty.target", { n: TARGETS[d.decade]! })}</span>
            </Button>
          )}
          <div className="grid grid-cols-5 gap-1 rounded-[14px] border border-line bg-ink-2 px-2 py-3">
            <Stat label={t("stat.team")} value={r.overall} />
            <Stat label={t("stat.att")} value={r.att} />
            <Stat label={t("stat.mid")} value={r.mid} />
            <Stat label={t("stat.def")} value={r.def} />
            <Stat label={t("stat.fit")} value={r.fit} />
          </div>
          {!played && (
            <div>
              <button type="button" aria-expanded={shapes} onClick={() => setShapes(!shapes)} className="flex min-h-11 items-center gap-2 text-[14px] text-ash-2 hover:text-chalk">
                {g("dynasty.shape")} <b className="font-display text-[18px] text-chalk">{getFormation(d.formation).label}</b>
              </button>
              {shapes && (
                <div className="flex flex-wrap gap-1.5">
                  <button type="button" onClick={() => set(reshape(d, bestShape(d)))} className="h-11 rounded-full border border-volt/50 px-4 text-[14px] font-semibold text-volt">
                    {g("dynasty.bestShape")}
                  </button>
                  {ALL_FORMATION_IDS.map((f) => (
                    <button key={f} type="button" aria-pressed={f === d.formation} onClick={() => set(reshape(d, f))} className={`h-11 rounded-full px-4 font-display text-[17px] font-bold tnum ${f === d.formation ? "bg-chalk text-ink" : "border border-chalk/15 text-ash-2 hover:text-chalk"}`}>
                      {getFormation(f).label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>
        <section>
          <Pitch formation={getFormation(d.formation)} players={players} variant="draft" showRatings className="h-[380px] w-full lg:h-[520px]" />
          {d.decade > 0 && (
            <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[12.5px] text-ash-2">
              {d.xi
                .filter((m) => m.age > 0)
                .sort((a, b) => b.age - a.age)
                .map((m) => (
                  <li key={m.id} className="tnum">
                    {getPlayerEra(m.id).shortName} <span className="text-loss">−{getPlayerEra(m.id).overall - memberPlayer(m).overall}</span>
                  </li>
                ))}
            </ul>
          )}
        </section>
      </div>
    </Shell>
  );
}

function Window({ d, set }: { d: D; set: (d: D) => void }) {
  const { g, t } = useExtra();
  const offer = useMemo(() => windowOffer(d), [d]);
  const moves = useMemo(() => offer.options.map((id) => bestMove(d, id)), [d, offer]);
  return (
    <div key={`${d.decade}-${d.window}`} className="flex flex-col gap-2 animate-rise">
      <div className="flex items-baseline justify-between text-[13.5px] text-ash-2">
        <span>{g("dynasty.window", { n: d.window + 1, max: SIGNINGS })}</span>
        <span className="tnum">{g("dynasty.target", { n: TARGETS[d.decade]! })}</span>
      </div>
      <SideRow eraId={offer.eraId} />
      {offer.options.map((id, i) => {
        const p = getPlayerEra(id);
        const m = moves[i]!;
        const up = m.gain > 0.05;
        return (
          <button key={id} type="button" onClick={() => set(decide(d, i))} className="flex min-h-[60px] items-center gap-3 rounded-[12px] border border-line bg-ink-2 px-3 py-2 text-left hover:border-volt/60">
            <span className="grid size-11 shrink-0 place-items-center rounded-full bg-chalk font-display text-[20px] font-bold text-ink tnum">{p.overall}</span>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate font-display text-[20px] font-bold leading-tight">{p.name}</span>
              <span className="truncate text-[12px] text-ash">
                {p.positions.map((x) => t(`pos.${x}`)).join(" · ")} · {g("dynasty.forOut", { name: getPlayerEra(m.out.id).shortName })}
              </span>
            </span>
            <span className={`shrink-0 font-display text-[20px] font-bold tnum ${up ? "text-volt" : "text-loss"}`}>
              {m.gain >= 0 ? "+" : "−"}
              {Math.abs(m.gain).toFixed(1)}
            </span>
          </button>
        );
      })}
      <Button variant="secondary" onClick={() => set(decide(d, null))} className="h-[52px] text-[19px]">
        {g("dynasty.pass")}
      </Button>
    </div>
  );
}

function Timeline({ d }: { d: D }) {
  const { g } = useExtra();
  return (
    <ol className="mb-4 grid grid-cols-6 gap-1">
      {DECADES.map((b, i) => {
        const s = d.seasons[i];
        const now = i === d.decade && !d.over;
        return (
          <li key={b} aria-current={now ? "step" : undefined} className={`flex min-w-0 flex-col items-center rounded-[10px] py-2 ${now ? "bg-chalk/[0.09]" : ""}`}>
            <span className={`font-display text-[22px] font-bold leading-none tnum ${s ? (s.met ? "text-volt" : "text-loss") : now ? "text-chalk" : "text-ash"}`}>{s ? s.points : TARGETS[i]}</span>
            <span className="mt-1 max-w-full truncate text-[10.5px] text-ash-2">{i === 0 ? "1950–79" : 1970 + i * 10}</span>
            <span className="sr-only">{g("dynasty.target", { n: TARGETS[i]! })}</span>
          </li>
        );
      })}
    </ol>
  );
}
