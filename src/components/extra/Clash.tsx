"use client";

import { useMemo, useState } from "react";
import type { FormationId, PlayerEra } from "@/types";
import { ALL_CLUB_ERAS, getClub, getClubEra } from "@/data";
import { eraStrength, freshSeed, getFormation, rngFor } from "@/engine";
import { chances, eraSide, playMatch, sideFrom, type Match, type Side } from "@/games/match";
import { arenaText } from "@/arena/i18n";
import { Pitch } from "../Pitch";
import { Button } from "../ui";
import { MatchCard } from "./MatchCard";
import { ShareButton, Shell, SideRow, SideSearch, useExtra } from "./kit";

const ME = "me";

export function Clash({ onBack, mine, a: a0, b: b0, onLive }: { onBack: () => void; onLive: (a: string, b: string) => void; mine: { formation: FormationId; lineup: PlayerEra[] } | null; a?: string; b?: string }) {
  const { g, side, lang } = useExtra();
  const [pair, setPair] = useState<[string, string]>(() => {
    // Two great sides that never met, so the first tap is already a match.
    const rng = rngFor(freshSeed(), "clash");
    const great = ALL_CLUB_ERAS.filter((e) => eraStrength(e) >= 88);
    const first = a0 ?? (mine ? ME : rng.pick(great).id);
    let second = b0 ?? rng.pick(great).id;
    while (second === first) second = rng.pick(great).id;
    return [first, second];
  });
  const [editing, setEditing] = useState<0 | 1 | null>(null);
  const [games, setGames] = useState<Match[]>([]);

  const sides = useMemo(() => pair.map((id): Side => (id === ME && mine ? sideFrom(ME, mine.lineup, mine.formation) : eraSide(id))) as [Side, Side], [pair, mine]);
  const p = useMemo(() => chances(...sides), [sides]);
  const name = (i: 0 | 1) => (pair[i] === ME ? g("cup.me") : side(pair[i]));
  const change = (i: 0 | 1, id: string) => {
    if (id === pair[1 - i]) return;
    setPair(i === 0 ? [id, pair[1]] : [pair[0], id]);
    setGames([]);
    setEditing(null);
  };
  const kick = () => setGames((x) => [playMatch(sides[0], sides[1], rngFor(freshSeed(), "kick"), false), ...x]);
  const [pw, pl] = [Math.round(p.win * 100), Math.round(p.loss * 100)];
  const last = games[0];
  const series = [games.filter((m) => m.winner === 0).length, games.filter((m) => m.winner === null).length, games.filter((m) => m.winner === 1).length] as const;
  const color = (i: 0 | 1) => (pair[i] === ME ? "var(--color-volt)" : getClub(getClubEra(pair[i]).clubId).color);

  return (
    <Shell title={g("clash.name")} onBack={onBack} wide>
      <div className="grid gap-2 md:grid-cols-2">
        {([0, 1] as const).map((i) => (
          <div key={i} className="flex min-w-0 flex-col gap-2">
            {pair[i] === ME ? (
              <button type="button" onClick={() => setEditing(editing === i ? null : i)} className="flex min-h-[52px] items-center gap-3 rounded-[12px] border border-line bg-ink-2 px-3 text-left hover:border-chalk/30">
                <span className="h-8 w-[3px] rounded-full bg-volt" aria-hidden />
                <span className="flex-1 font-display text-[23px] font-bold">{g("cup.me")}</span>
                <span className="text-[12.5px] text-ash-2">{g("clash.change")}</span>
              </button>
            ) : (
              <SideRow eraId={pair[i]} big onClick={() => setEditing(editing === i ? null : i)} right={<span className="text-[12.5px] text-ash-2">{g("clash.change")}</span>} />
            )}
            {editing === i && (
              <>
                {mine && !pair.includes(ME) && (
                  <button type="button" onClick={() => change(i, ME)} className="min-h-11 self-start text-[14px] text-volt">
                    {g("cup.me")}
                  </button>
                )}
                <SideSearch onPick={(id) => change(i, id)} filter={(id) => id !== pair[1 - i]} />
              </>
            )}
          </div>
        ))}
      </div>

      <section className="mt-4">
        <div className="flex h-3 gap-[2px] overflow-hidden rounded-full" aria-hidden>
          <span style={{ width: `${p.win * 100}%`, background: color(0) }} />
          <span className="bg-chalk/25" style={{ width: `${p.draw * 100}%` }} />
          <span style={{ width: `${p.loss * 100}%`, background: color(1) }} />
        </div>
        <div className="mt-1.5 grid grid-cols-3 text-[12.5px] text-ash-2">
          <Chance label={g("clash.win")} v={pw} />
          <Chance label={g("clash.draw")} v={100 - pw - pl} center />
          <Chance label={g("clash.win")} v={pl} right />
        </div>
        <p className="mt-1 text-[12px] text-ash">{g("clash.over90")}</p>
      </section>

      <Button onClick={kick} className="mt-4 h-[62px] w-full text-[26px]">
        {games.length ? g("clash.again") : g("clash.kick")}
      </Button>
      <Button variant="secondary" onClick={() => onLive(pair[0], pair[1])} className="mt-2 h-[54px] w-full text-[20px]" data-clash-live>
        {arenaText(lang, "live.watch")}
      </Button>
      {last && (
        <section className="mt-3 flex flex-col gap-2">
          <div key={games.length} className="animate-pop">
            <MatchCard match={last} a={name(0)} b={name(1)} mine />
          </div>
          <div className="flex items-center justify-between gap-3">
            <p className="text-[13.5px] text-ash-2 tnum">
              {games.length > 1 && (
                <>
                  {g("clash.series", { a: series[0], d: series[1], b: series[2] })} <span className="text-ash">({g("clash.seriesNote")})</span>
                </>
              )}
            </p>
            <ShareButton className="h-11! text-[17px]!" text={() => g("clash.share", { a: name(0), b: name(1), score: `${last.score[0]}–${last.score[1]}` })} />
          </div>
        </section>
      )}
      <div className="mt-5 grid gap-4 md:grid-cols-2">
        {([0, 1] as const).map((i) => (
          <figure key={i}>
            <figcaption className="mb-1.5 flex items-baseline justify-between text-[13.5px] text-ash-2">
              <span className="truncate">{name(i)}</span>
              <span className="font-display text-[19px] font-bold text-chalk tnum">{sides[i].ratings.overall}</span>
            </figcaption>
            <Pitch formation={getFormation(sides[i].formation)} players={sides[i].lineup} variant="draft" showRatings className="h-[360px] w-full" />
          </figure>
        ))}
      </div>
    </Shell>
  );
}

function Chance({ label, v, center = false, right = false }: { label: string; v: number; center?: boolean; right?: boolean }) {
  return (
    <span className={center ? "text-center" : right ? "text-right" : ""}>
      <b className="font-display text-[22px] font-bold leading-none text-chalk tnum">{v}%</b> {label}
    </span>
  );
}
