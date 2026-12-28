"use client";

import { useMemo, useState } from "react";
import type { FormationId, PlayerEra } from "@/types";
import { freshSeed } from "@/engine";
import { getClubEra } from "@/data";
import { playCup, type Cup as CupData, type Tie } from "@/games/cup";
import { eraSide, sideFrom, type Side } from "@/games/match";
import type { GameKey } from "@/games/i18n";
import type { GamesStore } from "@/games/store";
import { Button } from "../ui";
import { MatchCard, ScoreNote } from "./MatchCard";
import { ShareButton, Shell, SideSearch, useExtra } from "./kit";

/** Stage shown: 0 draw, 1–3 group matchdays, 4–7 knockout rounds. */
const LAST = 7;

export function Cup({ onBack, store, update, mine }: { onBack: () => void; store: GamesStore; update: (fn: (s: GamesStore) => GamesStore) => void; mine: { formation: FormationId; lineup: PlayerEra[] } | null }) {
  const { g, side } = useExtra();
  const [run, setRun] = useState<{ cup: CupData; club: string | null } | null>(null);
  const [stage, setStage] = useState(0);

  const enter = (me: Side, club: string | null) => {
    setRun({ cup: playCup(freshSeed(), { ...me, id: "me" }), club });
    setStage(0);
  };
  const advance = (to: number) => {
    setStage(to);
    if (run && to >= doneAt(run.cup) && stage < doneAt(run.cup))
      update((s) => ({ ...s, cup: { played: s.cup.played + 1, won: s.cup.won + (run.cup.reached === 5 ? 1 : 0), best: Math.max(s.cup.best, run.cup.reached) } }));
  };

  if (!run) {
    return (
      <Shell title={g("cup.name")} onBack={onBack}>
        <p className="mb-5 text-[14.5px] text-ash-2">{mine ? g("cup.tag") : g("cup.noXI")}</p>
        {mine && (
          <Button onClick={() => enter(sideFrom("me", mine.lineup, mine.formation), null)} className="mb-6 h-[64px] w-full text-[25px]">
            {g("cup.withMine")}
          </Button>
        )}
        <p className="mb-2 text-[14px] text-ash-2">{g("cup.withSide")}</p>
        <SideSearch onPick={(id) => enter(eraSide(id), id)} filter={(id) => getClubEra(id).kind === "club"} />
        {store.cup.played > 0 && <p className="mt-4 text-[13.5px] text-ash-2 tnum">{g("cup.tries", { n: store.cup.played, w: store.cup.won })}</p>}
      </Shell>
    );
  }

  const { cup } = run;
  const nameOf = (i: number) => (i === 0 ? (run.club ? side(run.club) : g("cup.me")) : side(cup.sides[i]!.id));
  const over = stage >= doneAt(cup);
  const outcome = g(`cup.out${cup.reached}` as GameKey);
  const next = stage + 1;

  return (
    <Shell title={g("cup.name")} onBack={onBack} wide>
      {over && (
        <section className="mb-4 rounded-[14px] bg-pitch px-4 py-4 animate-pop">
          <p className={`font-display text-[40px] font-extrabold uppercase leading-[0.95] ${cup.reached === 5 ? "text-volt" : ""}`}>{outcome}</p>
          {stage === LAST && cup.reached < 5 && <p className="mt-1 text-[14px] text-ash-2">{g("cup.champion", { side: nameOf(cup.champion) })}</p>}
          {cup.scorers.length > 0 && (
            <p className="mt-2 text-[13px] text-ash-2 tnum">
              {g("cup.scorers")}: {cup.scorers.slice(0, 5).map((s) => `${s.name} ${s.goals}`).join(", ")}
            </p>
          )}
          <div className="mt-3 grid max-w-[480px] grid-cols-2 gap-2">
            <Button onClick={() => setRun(null)} className="h-[54px] whitespace-nowrap px-2 text-[18px]">
              {g("cup.new")}
            </Button>
            <ShareButton
              text={() =>
                g("cup.share", {
                  outcome,
                  path: mineOf(cup)
                    .map(({ tie }) => {
                      const home = tie.a === 0;
                      const s = tie.match.score;
                      return `${home ? s[0] : s[1]}–${home ? s[1] : s[0]} ${nameOf(home ? tie.b : tie.a)}`;
                    })
                    .join("\n"),
                })
              }
            />
          </div>
        </section>
      )}
      {stage < LAST && (
        <div className="mb-4 flex gap-2">
          <Button variant={over ? "secondary" : "primary"} onClick={() => advance(next)} className="h-[58px] flex-1 px-3 text-[22px]">
            {next <= 3 ? g("cup.playMd", { n: next }) : g("cup.next", { round: g(`cup.round${next - 3}` as GameKey) })}
          </Button>
          {over && (
            <Button variant="secondary" onClick={() => advance(LAST)} className="h-[58px] flex-1 px-3 text-[19px]">
              {g("cup.finish")}
            </Button>
          )}
        </div>
      )}
      {stage >= 4 &&
        Array.from({ length: stage - 3 }, (_, k) => stage - 4 - k).map((k) => (
          <Round key={k} title={g(`cup.round${k + 1}` as GameKey)} ties={cup.rounds[k]!} nameOf={nameOf} />
        ))}
      <Groups cup={cup} played={Math.min(3, stage)} nameOf={nameOf} />
    </Shell>
  );
}

/** The stage at which the player's own cup is over. */
const doneAt = (c: CupData) => (c.reached === 0 ? 3 : Math.min(LAST, 3 + c.reached));
const mineOf = (c: CupData) => [
  ...c.groups.flatMap((x) => x.ties).filter((t) => t.a === 0 || t.b === 0).map((tie) => ({ tie })),
  ...c.rounds.flat().filter((t) => t.a === 0 || t.b === 0).map((tie) => ({ tie })),
];

function Round({ title, ties, nameOf }: { title: string; ties: Tie[]; nameOf: (i: number) => string }) {
  const own = ties.find((x) => x.a === 0 || x.b === 0);
  const rest = ties.filter((x) => x !== own);
  return (
    <section className="mb-5 animate-rise">
      <h2 className="mb-2 font-display text-[23px] font-bold">{title}</h2>
      {own && (
        <div className="mb-2">
          <MatchCard match={own.match} a={nameOf(own.a)} b={nameOf(own.b)} mine />
        </div>
      )}
      <ul className="grid gap-x-8 sm:grid-cols-2">
        {rest.map((x) => (
          <Line key={`${x.a}-${x.b}`} tie={x} nameOf={nameOf} />
        ))}
      </ul>
    </section>
  );
}

function Line({ tie, nameOf }: { tie: Tie; nameOf: (i: number) => string }) {
  const w = tie.match.winner;
  return (
    <li className="grid min-h-10 grid-cols-[1fr_auto_1fr] items-center gap-2 border-b border-line text-[13.5px]">
      <span className={`truncate ${w === 1 ? "text-ash" : ""}`}>{nameOf(tie.a)}</span>
      <span className="text-center font-display text-[17px] font-bold leading-none tnum">
        {tie.match.score[0]}–{tie.match.score[1]}
        {(tie.match.penalties || tie.match.extraTime) && (
          <span className="block font-sans text-[10.5px] font-medium text-ash">
            <ScoreNote match={tie.match} />
          </span>
        )}
      </span>
      <span className={`truncate text-right ${w === 0 ? "text-ash" : ""}`}>{nameOf(tie.b)}</span>
    </li>
  );
}

function Groups({ cup, played, nameOf }: { cup: CupData; played: number; nameOf: (i: number) => string }) {
  const { g } = useExtra();
  const own = cup.groups.findIndex((x) => x.table.some((r) => r.team === 0));
  const order = useMemo(() => [own, ...cup.groups.map((_, i) => i).filter((i) => i !== own)], [cup, own]);
  return (
    <section>
      <h2 className="mb-2 font-display text-[23px] font-bold">{played ? g("cup.round0") : g("cup.draw")}</h2>
      {played > 0 && (
        <div className="mb-3 grid gap-2 md:grid-cols-3">
          {cup.groups[own]!.ties.filter((x, i) => i < played * 2 && (x.a === 0 || x.b === 0)).map((x) => (
            <MatchCard key={`${x.a}-${x.b}`} match={x.match} a={nameOf(x.a)} b={nameOf(x.b)} mine />
          ))}
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {order.map((i) => (
          <Table key={i} title={g("cup.group", { x: "ABCDEFGH"[i]! })} cup={cup} group={i} played={played} nameOf={nameOf} />
        ))}
      </div>
    </section>
  );
}

function Table({ title, cup, group, played, nameOf }: { title: string; cup: CupData; group: number; played: number; nameOf: (i: number) => string }) {
  const { ties, table } = cup.groups[group]!;
  // Before the end the order is worked out from the matches already shown; the final table is the engine's.
  const rows =
    played >= 3
      ? table
      : table
          .map((r) => {
            const x = { ...r, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 };
            for (const { a, b, match } of ties.slice(0, played * 2)) {
              if (a !== r.team && b !== r.team) continue;
              const [f, c] = a === r.team ? match.score : [match.score[1], match.score[0]];
              x.gf += f;
              x.ga += c;
              x.pts += f > c ? 3 : f === c ? 1 : 0;
            }
            return x;
          })
          .sort((a, b) => b.pts - a.pts || b.gf - b.ga - (a.gf - a.ga) || b.gf - a.gf || a.team - b.team);
  return (
    <div className="rounded-[12px] border border-line bg-ink-2 px-3 py-2">
      <h3 className="mb-1 text-[12.5px] text-ash-2">{title}</h3>
      <ol>
        {rows.map((r, i) => (
          <li key={r.team} className={`flex min-h-8 items-center gap-2 text-[13.5px] ${r.team === 0 ? "font-semibold text-volt" : played >= 3 && i > 1 ? "text-ash" : ""}`}>
            <span className="min-w-0 flex-1 truncate">{nameOf(r.team)}</span>
            {played > 0 && (
              <>
                <span className="w-7 text-right text-[12px] text-ash tnum">{r.gf - r.ga > 0 ? `+${r.gf - r.ga}` : r.gf - r.ga}</span>
                <span className="w-5 text-right font-display text-[17px] font-bold tnum">{r.pts}</span>
              </>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}
