"use client";

import { useMemo, useState } from "react";
import { SPORT, newSeed, versionOf } from "../facts";
import type { ArenaKey } from "../i18n";
import { EFFECTS, ageOf, birthYears, canRetire, choose, dailyStart, legacy, nationsFor, play, retire, startLife, type Effect, type Life, type LifeSeason } from "../life";
import { Fact, useStage } from "./parts";
import { Button, ShareButton, Shell, css, dayLabel, useArena, type ArenaProps } from "./kit";

export function LifeScreen({ onBack, store, update, today, onPerson }: ArenaProps) {
  const { a, lang } = useArena();
  const [life, setLife] = useState<Life | null>(store.life.current);
  const keep = (next: Life | null) => {
    setLife(next);
    update((s) => {
      const over = next?.stage === "over" && next.seasons.length > 0;
      const pts = over ? legacy(next).points : 0;
      const day = next?.seed.startsWith("day-") ? next.seed.slice(4) : null;
      return { ...s, life: { current: next, best: Math.max(s.life.best, pts), day: over && day && !(day in s.life.day) ? { ...s.life.day, [day]: pts } : s.life.day } };
    });
    window.scrollTo(0, 0);
  };
  useStage(`${life?.stage}${life?.year}`);
  const daily = life?.seed === `day-${today}`;
  return (
    <Shell title={a("life.name")} onBack={onBack} right={life ? <span className="shrink-0 text-[13px] text-ash">{daily ? dayLabel(today, lang) : a("life.mine")}</span> : undefined}>
      {!life ? <Birth today={today} played={today in store.life.day} onStart={keep} /> : life.stage === "over" ? <End life={life} onAgain={() => keep(null)} onPerson={onPerson} /> : <Season life={life} onNext={keep} />}
    </Shell>
  );
}

function Birth({ today, played, onStart }: { today: string; played: boolean; onStart: (l: Life) => void }) {
  const { a, pos, country } = useArena();
  const day = useMemo(() => dailyStart(`day-${today}`), [today]);
  const [first, last] = birthYears();
  const [seed] = useState(newSeed);
  const [own, setOwn] = useState(() => dailyStart(seed));
  const [name, setName] = useState("");
  const nats = useMemo(() => nationsFor(own.born).map((c) => ({ c, n: country(c) })).sort((x, y) => x.n.localeCompare(y.n)), [own.born, country]);
  const nat = nats.some((x) => x.c === own.nat) ? own.nat : (nats[0]?.c ?? own.nat);
  const positions = [...new Set(SPORT.slots.map((s) => s.pos))];
  const who = name.trim().slice(0, 20) || a("you");
  return (
    <div className="flex flex-col gap-4">
      <p className="text-[15.5px] leading-snug text-ash-2">{a("life.tag")}</p>
      <label className="flex flex-col gap-1.5 text-[14px] text-ash-2">
        {a("life.yourName")}
        <input value={name} maxLength={20} onChange={(e) => setName(e.target.value)} className={css.input} autoComplete="off" />
      </label>
      {!played && (
        <section className={`${css.hero} flex flex-col gap-2 p-4`}>
          <h2 className={css.h2}>{a("life.today")}</h2>
          <p className="text-[14.5px] text-ash-2">
            {a("life.born")} {day.born} · {country(day.nat)} · {pos(day.pos)}
          </p>
          <Button onClick={() => onStart(startLife(`day-${today}`, { ...day, name: who }))} className={css.action} data-life-day>
            {a("life.begin")}
          </Button>
        </section>
      )}
      <section className="flex flex-col gap-3">
        <h2 className={css.h2}>{a("life.mine")}</h2>
        <label className="flex flex-col gap-1 text-[14px] text-ash-2">
          <span className="flex items-baseline justify-between">
            {a("life.born")} <b className={`${css.num} text-[28px] text-chalk`}>{own.born}</b>
          </span>
          <input type="range" min={first} max={last} value={own.born} onChange={(e) => setOwn({ ...own, born: Number(e.target.value) })} className={`h-11 w-full ${css.range}`} />
        </label>
        <div className="grid grid-cols-2 gap-2">
          <label className="flex min-w-0 flex-col gap-1.5 text-[14px] text-ash-2">
            {a("life.nat")}
            <select value={nat} onChange={(e) => setOwn({ ...own, nat: e.target.value })} className={css.input}>
              {nats.map((x) => (
                <option key={x.c} value={x.c}>
                  {x.n}
                </option>
              ))}
            </select>
          </label>
          <label className="flex min-w-0 flex-col gap-1.5 text-[14px] text-ash-2">
            {a("life.pos")}
            <select value={own.pos} onChange={(e) => setOwn({ ...own, pos: e.target.value })} className={css.input}>
              {positions.map((p) => (
                <option key={p} value={p}>
                  {pos(p)}
                </option>
              ))}
            </select>
          </label>
        </div>
        <Button variant={played ? "primary" : "secondary"} onClick={() => onStart(startLife(newSeed(), { ...own, nat, name: who }))} className={css.action} data-life-own>
          {a("life.begin")}
        </Button>
      </section>
      <p className="text-[13px] leading-snug text-ash">{a("life.true")}</p>
    </div>
  );
}

function Season({ life, onNext }: { life: Life; onNext: (l: Life) => void }) {
  const { a, side, pos, country } = useArena();
  const last = life.seasons.at(-1);
  return (
    <div className="flex flex-col gap-4">
      <header className={`${css.hero} flex flex-col gap-3 p-4`}>
        <div className="flex items-end justify-between gap-3">
          <div className="min-w-0">
            <p className={`${css.huge} truncate text-[32px]`}>{life.name}</p>
            <p className="mt-1 text-[14px] text-ash-2">
              {a("life.age", { n: ageOf(life) })} · {pos(life.pos)} · {country(life.nat)}
            </p>
          </div>
          <span className={`${css.num} text-[56px] ${css.mine}`}>{Math.round(life.rating)}</span>
        </div>
        <div className="grid grid-cols-2 gap-4">
          {(
            [
              ["life.body", life.body],
              ["life.fame", life.fame],
            ] as const
          ).map(([k, v]) => (
            <div key={k} className="text-[13px] text-ash-2">
              {a(k)}
              <span className="mt-1 block h-2 overflow-hidden rounded-full bg-chalk/10" role="meter" aria-label={a(k)} aria-valuenow={Math.round(v)} aria-valuemin={0} aria-valuemax={100}>
                <span className={`block h-full rounded-full ${css.bar}`} style={{ width: `${v}%` }} />
              </span>
            </div>
          ))}
        </div>
      </header>

      {life.stage === "offers" ? (
        <section className="flex flex-col gap-2 animate-rise">
          <h2 className={css.h2}>{a("life.calls", { year: life.year })}</h2>
          {life.offers.map((o, i) => {
            const r = o.rival ? versionOf(o.rival) : null;
            return (
              <button key={o.side ?? "home"} type="button" data-offer={i} onClick={() => onNext(play(life, o))} className={`${css.row} min-h-[66px] hover:border-chalk/40`}>
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className={`${css.display} text-[21px] leading-tight`}>{o.side ? side(o.side) : a("life.academy")}</span>
                  <span className="text-[13px] leading-snug text-ash-2">{r ? a("life.rival", { name: r.name, r: r.rating }) : a("life.free")}</span>
                </span>
                {o.stay && <span className={`shrink-0 text-[13px] font-semibold ${css.mine}`}>{a("life.stay")}</span>}
              </button>
            );
          })}
        </section>
      ) : (
        last && (
          <section className="flex flex-col gap-3 animate-rise" data-life-report>
            <Report s={last} />
            {life.card ? (
              <div className="flex flex-col gap-2">
                <h2 className={`${css.display} text-[22px] leading-[1.15]`}>{a(`card.${life.card}` as ArenaKey)}</h2>
                {([0, 1] as const).map((i) => (
                  <button key={i} type="button" data-card={i} onClick={() => onNext(choose(life, i))} className={`${css.row} min-h-[58px] justify-between hover:border-chalk/40`}>
                    <span className={`${css.display} text-[19px]`}>{a(`card.${life.card}.${i}` as ArenaKey)}</span>
                    <Effects e={EFFECTS[life.card!][i]} />
                  </button>
                ))}
              </div>
            ) : (
              <Button onClick={() => onNext(retire(life))} className={css.action}>
                {a("life.retire")}
              </Button>
            )}
            {life.card && canRetire(life) && (
              <button type="button" className={`${css.quiet} self-start`} onClick={() => onNext(retire(life))} data-retire>
                {a("life.retire")}
              </button>
            )}
          </section>
        )
      )}
      {life.seasons.length > (life.stage === "report" ? 1 : 0) && <History seasons={life.stage === "report" ? life.seasons.slice(0, -1) : life.seasons} />}
    </div>
  );
}

function Effects({ e }: { e: Effect }) {
  const { a } = useArena();
  if (e.gamble) return <span className="shrink-0 text-[13px] text-ash-2">{a("card.gamble")}</span>;
  return (
    <span className="flex shrink-0 flex-col items-end text-[12.5px] font-semibold leading-snug">
      {(["talent", "body", "fame"] as const).map((k) =>
        e[k] ? (
          <span key={k} className={e[k]! > 0 ? css.mine : css.lose}>
            {e[k]! > 0 ? "+" : "−"} {a(`life.${k}`)}
          </span>
        ) : null,
      )}
    </span>
  );
}

function Report({ s }: { s: LifeSeason }) {
  const { a, side, nth } = useArena();
  const lines = honours(s, a);
  return (
    <div className={`${css.card} flex flex-col gap-2 p-4`}>
      <p className={`${css.display} text-[21px] leading-tight`}>
        <span className="tnum text-ash-2">{s.year}</span> {s.side ? side(s.side) : a("life.academy")}
      </p>
      <p className="text-[15px]">
        {a("life.appsN", { n: s.apps })} · {a("scored", { n: s.scored })}
        {s.rank !== null && s.rank > 1 && ` · ${a("life.rank", { n: nth(s.rank) })}`}
        {s.caps > 0 && ` · ${a("life.caps", { n: s.caps })}`}
      </p>
      {lines.map((l) => (
        <p key={l} className={`${css.display} text-[20px] leading-tight ${css.mine}`}>
          {l}
        </p>
      ))}
      <p className="text-[13.5px] text-ash-2">
        {s.world === 1 ? a("life.best") : a("life.world", { n: nth(s.world) })}
        {s.injured && ` · ${a("life.hurt")}`}
      </p>
    </div>
  );
}
const honours = (s: LifeSeason, a: ReturnType<typeof useArena>["a"]) => [
  ...(s.rank === 1 ? [a("life.champion")] : []),
  ...(s.continental ? [a("life.continental")] : []),
  ...(s.worldCup === "won" ? [a("life.wcWon")] : s.worldCup === "played" ? [a("life.wcPlayed")] : []),
];

function History({ seasons }: { seasons: LifeSeason[] }) {
  const { a, side } = useArena();
  return (
    <section>
      <h2 className="mb-1 text-[14px] text-ash-2">{a("life.seasons")}</h2>
      <ol className="flex flex-col">
        {[...seasons].reverse().map((s) => (
          <li key={s.year} className="flex items-baseline gap-3 border-b border-line py-2 text-[14.5px]">
            <span className="tnum w-10 shrink-0 text-ash">{s.year}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate">{s.side ? side(s.side) : a("life.academy")}</span>
              {honours(s, a).length > 0 && <span className={`block text-[13px] ${css.mine}`}>{honours(s, a).join(" · ")}</span>}
            </span>
            <span className="tnum shrink-0 text-[13px] text-ash-2">
              {s.apps} · {s.scored}
            </span>
            <span className={`${css.num} w-7 shrink-0 text-right text-[18px]`}>{s.rating}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

function End({ life, onAgain, onPerson }: { life: Life; onAgain: () => void; onPerson: (id: string) => void }) {
  const { a, pos, country } = useArena();
  const l = useMemo(() => legacy(life), [life]);
  const honoursWon = [
    ["life.leagues", l.leagues],
    ["life.cups", l.continental],
    ["life.wcs", l.worldCups],
    ["life.bests", l.best],
  ] as const;
  return (
    <div className="flex flex-col gap-5">
      <section className={`${css.hero} flex flex-col gap-4 p-4 animate-pop`}>
        <div>
          <p className="text-[14px] text-ash-2">
            {life.seasons[0]!.year}–{life.seasons.at(-1)!.year} · {pos(life.pos)} · {country(life.nat)}
          </p>
          <h2 className={`${css.huge} text-[44px] [overflow-wrap:anywhere]`}>{life.name}</h2>
          <p className="mt-1 text-[15px]">{a("life.peak", { r: l.peak, year: l.peakYear })}</p>
        </div>
        <dl className="grid grid-cols-4 gap-2">
          <Fact label={a("life.apps")} value={l.apps} />
          <Fact label={a("scored.t")} value={l.scored} />
          <Fact label={a("life.capsT")} value={l.caps} />
          <Fact label={a("life.legacy")} value={l.points} mine />
        </dl>
      </section>
      <dl className="grid grid-cols-2 gap-x-3 gap-y-4 min-[480px]:grid-cols-4">
        {honoursWon.map(([k, v]) => (
          <Fact key={k} label={a(k)} value={v} mine={v > 0} />
        ))}
      </dl>
      <p className="text-[15px] leading-snug">{l.above > 1 ? a("life.above", { n: l.above }) : a(l.above ? "life.above1" : "life.above0")}</p>
      {l.mates.length > 0 && (
        <section>
          <h3 className="mb-1.5 text-[14px] text-ash-2">{a("life.mates")}</h3>
          <div className="flex flex-wrap gap-1.5">
            {l.mates.map((k) => {
              const v = versionOf(k)!;
              return (
                <button key={k} type="button" onClick={() => onPerson(v.person)} className={`${css.chip} ${css.off}`}>
                  {v.name} <span className="tnum text-chalk">{v.rating}</span>
                </button>
              );
            })}
          </div>
        </section>
      )}
      <div className="grid grid-cols-2 gap-2">
        <Button onClick={onAgain} className="h-[54px]! px-2! text-[20px]!" data-life-again>
          {a("again")}
        </Button>
        <ShareButton text={() => a("life.share", { born: life.born, apps: l.apps, sc: a("scored", { n: l.scored }), peak: l.peak, pts: l.points })} />
      </div>
      <History seasons={life.seasons} />
    </div>
  );
}
