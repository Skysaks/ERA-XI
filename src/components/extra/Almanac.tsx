"use client";

import { useMemo, useState } from "react";
import { ALL_CLUB_ERAS, DATA_STATS, getClub, getClubEra, getPlayerEra } from "@/data";
import { getFormation } from "@/engine";
import { useKnowledge } from "@/knowledge/catalog";
import { eraContextLines } from "@/knowledge/eraContext";
import { eraFacts, factMessage } from "@/knowledge/facts";
import { eraSide } from "@/games/match";
import { allPersons, countryOf, fold, getPerson, personIdOf, searchPersons, squadOf, type Person } from "@/games/world";
import { Pitch } from "../Pitch";
import { Button } from "../ui";
import { PersonRow, SearchBox, Shell, SideRow, useExtra, useSideSearch, type ExtraScreen } from "./kit";

type Hit = { kind: "person"; id: string } | { kind: "side"; id: string };

export function Almanac({ onBack, go, person, era }: { onBack: () => void; go: (s: ExtraScreen) => void; person?: string; era?: string }) {
  if (person) return <PersonPage key={person} p={getPerson(person)} onBack={onBack} go={go} />;
  if (era) return <SidePage key={era} id={era} onBack={onBack} go={go} />;
  return <Index onBack={onBack} go={go} />;
}

function Index({ onBack, go }: { onBack: () => void; go: (s: ExtraScreen) => void }) {
  const { g, side, team, country, t, lang } = useExtra();
  const sides = useSideSearch();
  const find = useMemo(
    () => (q: string): Hit[] => [...sides(q, 5).map((id): Hit => ({ kind: "side", id })), ...searchPersons(q, 7).map((p): Hit => ({ kind: "person", id: p.id }))],
    [sides],
  );
  const [open, setOpen] = useState<string | null>(null);
  const groups = useMemo(() => {
    const by = new Map<string, string[]>();
    for (const e of ALL_CLUB_ERAS) {
      const key = e.kind === "nation" ? "nations" : getClub(e.clubId).country;
      by.set(key, [...(by.get(key) ?? []), e.id]);
    }
    const name = (k: string) => (k === "nations" ? g("almanac.nations") : country(k));
    return [...by]
      .map(([key, ids]) => ({ key, name: name(key), ids: ids.sort((a, b) => fold(team(getClubEra(a).clubId)).localeCompare(fold(team(getClubEra(b).clubId))) || getClubEra(a).startYear - getClubEra(b).startYear) }))
      .sort((a, b) => Number(b.key === "nations") - Number(a.key === "nations") || a.name.localeCompare(b.name, lang));
  }, [country, g, lang, team]);
  return (
    <Shell title={g("almanac.name")} onBack={onBack}>
      <SearchBox
        label={g("search.any")}
        find={find}
        keyOf={(x) => `${x.kind}-${x.id}`}
        textOf={(x) => (x.kind === "side" ? side(x.id) : getPerson(x.id).name)}
        metaOf={(x) => (x.kind === "side" ? g("almanac.sides") : `${t(`pos.${getPerson(x.id).position}`)} · ${getPerson(x.id).peak}`)}
        onPick={(x) => go(x.kind === "side" ? { id: "almanac", era: x.id } : { id: "almanac", person: x.id })}
      />
      <p className="mt-2 text-[13px] text-ash tnum">{g("almanac.tag", { p: allPersons().length.toLocaleString(lang), e: DATA_STATS.eras })}</p>
      <h2 className="mb-1 mt-5 font-display text-[22px] font-bold">{g("almanac.browse")}</h2>
      <ul>
        {groups.map((x) => (
          <li key={x.key} className="border-b border-line">
            <button type="button" aria-expanded={open === x.key} onClick={() => setOpen(open === x.key ? null : x.key)} className="flex min-h-12 w-full items-center justify-between text-left text-[15.5px] hover:text-volt">
              {x.name} <span className="text-[13px] text-ash tnum">{x.ids.length}</span>
            </button>
            {open === x.key && (
              <div className="flex flex-col gap-1.5 pb-3">
                {x.ids.map((id) => (
                  <SideRow key={id} eraId={id} onClick={() => go({ id: "almanac", era: id })} />
                ))}
              </div>
            )}
          </li>
        ))}
      </ul>
    </Shell>
  );
}

function PersonPage({ p, onBack, go }: { p: Person; onBack: () => void; go: (s: ExtraScreen) => void }) {
  const { g, t, country } = useExtra();
  const code = countryOf(p);
  const mates = useMemo(() => new Set(p.versions.flatMap((v) => [...squadOf(v.slice(0, v.indexOf(":")))])).size - 1, [p]);
  return (
    <Shell title={g("almanac.name")} onBack={onBack}>
      <div className="rounded-[14px] bg-pitch px-4 py-4">
        <h2 className="font-display text-[42px] font-extrabold uppercase leading-[0.92] [overflow-wrap:anywhere]">{p.name}</h2>
        <p className="mt-2 text-[14px] text-ash-2">{[t(`pos.${p.position}`), code && country(code), g("almanac.mates", { n: mates })].filter(Boolean).join(" · ")}</p>
      </div>
      <h3 className="mb-2 mt-5 font-display text-[22px] font-bold">{g("almanac.career")}</h3>
      <div className="flex flex-col gap-2">
        {p.versions.map((v) => {
          const x = getPlayerEra(v);
          return (
            <SideRow
              key={v}
              eraId={x.clubEraId}
              sub={`${x.positions.map((q) => t(`pos.${q}`)).join(" · ")} · ${t(`role.${x.roles[0]}`)}`}
              right={<span className={`font-display text-[26px] font-bold tnum ${x.overall === p.peak ? "text-volt" : ""}`}>{x.overall}</span>}
              onClick={() => go({ id: "almanac", era: x.clubEraId })}
            />
          );
        })}
      </div>
    </Shell>
  );
}

function SidePage({ id, onBack, go }: { id: string; onBack: () => void; go: (s: ExtraScreen) => void }) {
  const { g, side, lang } = useExtra();
  const kt = useKnowledge(lang);
  const e = getClubEra(id);
  const best = eraSide(id);
  const context = kt ? eraContextLines(kt, id, 5) : null;
  const facts = kt ? eraFacts(id).map(factMessage) : [];
  const lines = [...facts.map((f) => kt!(f.key, f.params)), context?.honours, context?.coach, context?.style].filter((x): x is string => Boolean(x));
  const squad = e.playerEraIds.map(getPlayerEra).sort((a, b) => b.overall - a.overall);
  return (
    <Shell title={g("almanac.name")} onBack={onBack} wide>
      <div className="flex items-end gap-3 rounded-[14px] bg-pitch px-4 py-4">
        <span className="h-14 w-1 shrink-0 rounded-full" style={{ background: getClub(e.clubId).color }} aria-hidden />
        <h2 className="min-w-0 flex-1 font-display text-[38px] font-extrabold uppercase leading-[0.92] [overflow-wrap:anywhere]">{side(id)}</h2>
        <span className="font-display text-[44px] font-extrabold leading-none text-volt tnum">{best.ratings.overall}</span>
      </div>
      {lines.length > 0 && (
        <ul className="mt-3 flex flex-col gap-1 text-[14px] text-ash-2">
          {[...new Set(lines)].map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
      )}
      <div className="mt-4 grid gap-6 lg:grid-cols-2">
        <section>
          <h3 className="mb-2 flex items-baseline justify-between font-display text-[22px] font-bold">
            {g("almanac.bestXI")} <span className="text-[17px] text-ash-2">{getFormation(best.formation).label}</span>
          </h3>
          <Pitch formation={getFormation(best.formation)} players={best.lineup} variant="draft" showRatings className="h-[380px] w-full lg:h-[500px]" />
          <Button variant="secondary" onClick={() => go({ id: "clash", a: id })} className="mt-2 h-[52px] w-full text-[19px]">
            {g("almanac.clash")}
          </Button>
        </section>
        <section>
          <h3 className="mb-2 font-display text-[22px] font-bold">{g("almanac.squad")}</h3>
          <div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
            {squad.map((x) => (
              <PersonRow key={x.id} person={{ ...getPerson(personIdOf(x.id)), name: x.name, position: x.positions[0]!, peak: x.overall }} onClick={() => go({ id: "almanac", person: personIdOf(x.id) })} />
            ))}
          </div>
        </section>
      </div>
    </Shell>
  );
}
