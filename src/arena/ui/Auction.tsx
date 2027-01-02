"use client";

import { useMemo, useState } from "react";
import { MATCHDAYS, STYLES, bid, maxBid, newAuction, pass, served, table, type Auction } from "../auction";
import { SPORT, newSeed, versionOf } from "../facts";
import { auctionSide, setupOf } from "../live";
import { LiveMatch } from "./Live";
import { signed, useStage } from "./parts";
import { Button, ShareButton, Shell, css, levelOf, scoreOnly, useArena, type ArenaProps } from "./kit";

interface Played {
  home: number;
  away: number;
  score: [number, number];
}
/** What is kept between visits. */
export interface AuctionSave {
  auction: Auction;
  results: Played[];
}
export const auctionValid = (x: unknown): x is AuctionSave => {
  const s = x as AuctionSave | null;
  return Boolean(s?.auction?.squads && Array.isArray(s.results) && [...s.auction.lots, ...s.auction.squads.flat()].every((v) => !v || versionOf(v.key)) && s.auction.squads[0]!.length === SPORT.size);
};

export function AuctionScreen({ onBack, store, update, onPerson }: ArenaProps) {
  const { a, side, pos, nth } = useArena();
  const [save, setSave] = useState<AuctionSave | null>(() => (auctionValid(store.auction.current) ? store.auction.current : null));
  const [live, setLive] = useState(false);
  const keep = (next: AuctionSave | null, more: Partial<typeof store.auction> = {}) => {
    setSave(next);
    update((s) => ({ ...s, auction: { ...s.auction, ...more, current: next } }));
  };
  const name = (m: number) => a(`auction.${STYLES[m]!}`);
  const x = save?.auction;
  useStage(`${Boolean(x)}${x?.done}${live}${save?.results.length}`);
  const sides = useMemo(() => (x?.done ? x.squads.map((sq, m) => auctionSide(m, sq.map((v) => v!.key))) : null), [x]);

  if (!save || !x)
    return (
      <Shell title={a("auction.name")} onBack={onBack}>
        <p className="text-[15.5px] leading-snug text-ash-2">{a("auction.tag")}</p>
        <p className="my-3 text-[14px] leading-snug text-ash">{a("auction.rule")}</p>
        <Button onClick={() => keep({ auction: newAuction(newSeed()), results: [] })} className={css.action} data-auction-go>
          {a("start")}
        </Button>
      </Shell>
    );

  if (!x.done) {
    const lot = x.lots[x.lot]!;
    const top = maxBid(x, 0);
    const act = (next: Auction) => keep({ ...save, auction: next });
    const last = x.log.at(-1);
    return (
      <Shell title={a("auction.name")} onBack={onBack} right={<span className="shrink-0 text-[13px] text-ash">{a("auction.round", { n: x.round + 1, max: SPORT.size })}</span>} wide>
        <div className="grid gap-4 md:grid-cols-[1fr_320px]">
          <div className="flex min-w-0 flex-col gap-3">
            <section key={lot.key} className={`${css.hero} flex flex-col gap-2 p-4 animate-rise`} data-lot={lot.key}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[14px] text-ash-2">
                    {pos(SPORT.slots[x.order[x.round]!]!.pos)} · {side(lot.side)}
                  </p>
                  <h2 className={`${css.huge} text-[38px] [overflow-wrap:anywhere]`}>{lot.name}</h2>
                </div>
                <span className={`${css.num} text-[52px]`}>{lot.rating}</span>
              </div>
              <p role="status" className={`${css.display} text-[20px]`}>
                {a("auction.leads", { who: name(x.leader ?? 0), n: x.price })}
              </p>
            </section>
            <div className="grid grid-cols-3 gap-2">
              {[1, 5, 15].map((d) => (
                <Button key={d} disabled={x.price + d > top} onClick={() => act(bid(x, x.price + d))} className="h-[62px]! whitespace-nowrap px-1! text-[19px]! min-[380px]:text-[22px]!" data-bid={d}>
                  {a("auction.bid", { n: x.price + d })}
                </Button>
              ))}
            </div>
            <Button variant="secondary" onClick={() => act(pass(x))} className="h-[54px]! text-[20px]!" data-pass>
              {a("auction.pass")}
            </Button>
            <p className="text-[14px] text-ash-2">{a("auction.left", { n: x.budget[0]!, max: top })}</p>
            {x.lot + 1 < x.lots.length && (
              <section>
                <h3 className="mb-1.5 text-[14px] text-ash-2">{a("auction.still")}</h3>
                <ul className="flex flex-col gap-1.5">
                  {x.lots.slice(x.lot + 1).map((v) => (
                    <li key={v.key} className={css.row}>
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className={`${css.display} truncate text-[18px] leading-tight`}>{v.name}</span>
                        <span className="truncate text-[12.5px] text-ash-2">{side(v.side)}</span>
                      </span>
                      <span className={`${css.num} text-[20px]`}>{v.rating}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {last && <p className="text-[13.5px] text-ash">{a("auction.sold", { name: versionOf(last.version)!.name, who: name(last.manager), n: last.price })}</p>}
          </div>
          <Room x={x} name={name} />
        </div>
      </Shell>
    );
  }

  const results = save.results;
  const day = results.length / 2;
  const rows = table(results);
  const over = day >= MATCHDAYS.length;
  const place = rows.findIndex((r) => r.m === 0) + 1;
  const mine = over ? null : MATCHDAYS[day]!.find((p) => p.includes(0))!;
  const rival = mine ? (mine[0] === 0 ? mine[1] : mine[0]) : 0;
  const finish = (mineScore: [number, number]) => {
    const other = MATCHDAYS[day]!.find((p) => !p.includes(0))!;
    const s = scoreOnly(sides![other[0]]!, sides![other[1]]!, `${x.seed}:${day}:x`);
    const next = [...results, { home: 0, away: rival, score: mineScore }, { home: other[0], away: other[1], score: s }];
    const end = next.length / 2 >= MATCHDAYS.length;
    const won = end && table(next)[0]!.m === 0;
    keep({ ...save, results: next }, end ? { played: store.auction.played + 1, won: store.auction.won + (won ? 1 : 0) } : {});
    setLive(false);
  };
  if (live && sides && !over)
    return (
      <Shell title={a("auction.day", { n: day + 1 })} onBack={() => setLive(false)} wide>
        <LiveMatch a={setupOf(sides[0]!, name(0))} b={setupOf(sides[rival]!, name(rival))} seed={`${x.seed}:live:${day}`} doneLabel={a("next")} onDone={finish} />
      </Shell>
    );
  const buys = x.squads[0]!.map((v, i) => ({ v: v!, p: x.paid[0]![i]! }));
  const best = buys.reduce((p, q) => (q.v.rating - q.p * 0.28 > p.v.rating - p.p * 0.28 ? q : p));

  return (
    <Shell title={a("auction.name")} onBack={onBack} wide>
      <div className="grid gap-5 md:grid-cols-[1fr_320px]">
        <div className="flex min-w-0 flex-col gap-4">
          {over ? (
            <section className="flex flex-col gap-3 animate-pop">
              <p className={`${css.huge} text-[40px] ${place === 1 ? css.mine : ""}`}>{place === 1 ? a("auction.champion") : a("auction.place", { n: nth(place) })}</p>
              <p className="text-[15px] text-ash-2">{a("auction.best", { name: best.v.name, r: best.v.rating, n: best.p })}</p>
              <div className="grid grid-cols-2 gap-2">
                <Button onClick={() => keep({ auction: newAuction(newSeed()), results: [] })} className="h-[54px]! px-2! text-[20px]!">
                  {a("auction.again")}
                </Button>
                <ShareButton text={() => a("auction.share", { n: nth(place), name: best.v.name, r: best.v.rating, p: best.p })} />
              </div>
            </section>
          ) : (
            <section className={`${css.hero} flex flex-col gap-3 p-4`}>
              <p className="text-[14px] text-ash-2">{day === 0 ? a("auction.over") : a("auction.day", { n: day + 1 })}</p>
              <p className={`${css.huge} text-[30px]`}>
                {name(0)} <span className="text-ash-2">{levelOf(sides![0]!)}</span> – {name(rival)} <span className="text-ash-2">{levelOf(sides![rival]!)}</span>
              </p>
              <div className="grid grid-cols-2 gap-2">
                <Button onClick={() => setLive(true)} className="h-[56px]! px-2! text-[20px]!" data-auction-live>
                  {a("auction.live")}
                </Button>
                <Button variant="secondary" onClick={() => finish(scoreOnly(sides![0]!, sides![rival]!, `${x.seed}:${day}`))} className="h-[56px]! px-2! text-[20px]!" data-auction-quick>
                  {a("auction.quick")}
                </Button>
              </div>
            </section>
          )}
          <table className="w-full text-[15px]">
            <thead>
              <tr className="text-[12.5px] text-ash">
                <td className="w-7" />
                <td />
                {(["col.p", "col.diff", "col.pts"] as const).map((k) => (
                  <th key={k} scope="col" className="w-11 pb-1 text-right font-semibold">
                    {a(k)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.m} className={`h-11 border-t border-line ${r.m === 0 ? css.mine : ""}`}>
                  <td className="tnum text-ash-2">{i + 1}</td>
                  <th scope="row" className={`${css.display} text-left text-[18px]`}>
                    {name(r.m)}
                  </th>
                  <td className="tnum text-right">{r.played}</td>
                  <td className="tnum text-right">{signed(r.f - r.a)}</td>
                  <td className={`${css.num} text-right text-[20px]`}>{r.pts}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {results.length > 0 && (
            <ul className="flex flex-col text-[14.5px] text-ash-2">
              {results.map((r, i) => (
                <li key={i} className="grid grid-cols-[1fr_auto_1fr] gap-3 border-b border-line py-2">
                  <span className={r.home === 0 ? "text-chalk" : ""}>{name(r.home)}</span>
                  <span className="tnum text-chalk">
                    {r.score[0]}–{r.score[1]}
                  </span>
                  <span className="text-right">{name(r.away)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <Room x={x} name={name} onPerson={onPerson} />
      </div>
    </Shell>
  );
}

/** Everyone's purse, and your team so far. */
function Room({ x, name, onPerson }: { x: Auction; name: (m: number) => string; onPerson?: (id: string) => void }) {
  const { pos } = useArena();
  const [who, setWho] = useState(0);
  return (
    <aside className="flex min-w-0 flex-col gap-2">
      <div className="grid grid-cols-2 gap-1.5">
        {STYLES.map((_, m) => (
          <button key={m} type="button" aria-pressed={who === m} onClick={() => setWho(m)} className={`flex min-h-[54px] flex-col justify-center rounded-[10px] border px-3 text-left ${who === m ? css.on : css.off}`}>
            <span className="truncate text-[13px] font-semibold">{name(m)}</span>
            <span className={`${css.num} text-[20px]`}>
              {x.budget[m]} {!x.done && served(x, m) && <span aria-hidden>✓</span>}
            </span>
          </button>
        ))}
      </div>
      <ul className="flex flex-col">
        {SPORT.slots.map((s, i) => {
          const v = x.squads[who]![i];
          return (
            <li key={s.id} className="border-b border-line">
              <button type="button" disabled={!v || !onPerson} onClick={() => v && onPerson?.(v.person)} className="flex min-h-10 w-full items-center gap-2 text-left text-[14.5px]">
                <span className="w-9 shrink-0 text-[12.5px] font-semibold text-ash-2">{pos(s.pos)}</span>
                <span className="min-w-0 flex-1 truncate">{v?.name ?? <span className="text-ash">–</span>}</span>
                {v && (
                  <>
                    <span className="tnum text-[13px] text-ash-2">{x.paid[who]![i]}</span>
                    <span className={`${css.num} w-7 text-right text-[17px]`}>{v.rating}</span>
                  </>
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </aside>
  );
}
