"use client";

import type { Match } from "@/games/match";
import { useExtra } from "./kit";

export function ScoreNote({ match }: { match: Match }) {
  const { g } = useExtra();
  if (match.penalties) return <>{g("pens", { a: match.penalties[0], b: match.penalties[1] })}</>;
  return match.extraTime ? <>{g("aet")}</> : null;
}

/** Scorers of one side: "Pelé 12', 60'". */
export function goalsOf(match: Match, s: 0 | 1): string[] {
  const by = new Map<string, number[]>();
  for (const x of match.goals) if (x.side === s) by.set(x.scorer, [...(by.get(x.scorer) ?? []), x.minute]);
  return [...by].map(([name, mins]) => `${name} ${mins.map((m) => `${m}'`).join(", ")}`);
}

export function MatchCard({ match, a, b, mine = false }: { match: Match; a: string; b: string; mine?: boolean }) {
  return (
    <div className={`rounded-[14px] px-3 py-3 ${mine ? "bg-pitch" : "border border-line bg-ink-2"}`}>
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
        <span className={`min-w-0 font-display text-[19px] font-bold leading-[1.05] [overflow-wrap:anywhere] ${match.winner === 1 ? "text-ash-2" : ""}`}>{a}</span>
        <span className="flex flex-col items-center">
          <span className="font-display text-[34px] font-extrabold leading-none tnum">
            {match.score[0]}–{match.score[1]}
          </span>
          <span className="text-[11.5px] text-ash-2">
            <ScoreNote match={match} />
          </span>
        </span>
        <span className={`min-w-0 text-right font-display text-[19px] font-bold leading-[1.05] [overflow-wrap:anywhere] ${match.winner === 0 ? "text-ash-2" : ""}`}>{b}</span>
      </div>
      {match.goals.length > 0 && (
        <div className="mt-2 grid grid-cols-2 gap-3 text-[12px] leading-snug text-ash-2 tnum">
          <ul>{goalsOf(match, 0).map((x) => <li key={x}>{x}</li>)}</ul>
          <ul className="text-right">{goalsOf(match, 1).map((x) => <li key={x}>{x}</li>)}</ul>
        </div>
      )}
    </div>
  );
}
