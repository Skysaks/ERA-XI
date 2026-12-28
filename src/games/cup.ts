/**
 * LEGENDS CUP — a finished XI against national sides at their best: eight groups of four, then
 * knockouts. The whole tournament is fixed by the seed; the screen only reveals it round by round.
 */
import { ALL_CLUB_ERAS, getClubEra } from "@/data";
import { rngFor } from "@/engine";
import { eraSide, playMatch, type Match, type Side } from "./match";

export interface Tie {
  /** Team indices into Cup.sides. */
  a: number;
  b: number;
  match: Match;
}

export interface Row {
  team: number;
  w: number;
  d: number;
  l: number;
  gf: number;
  ga: number;
  pts: number;
}

export interface Cup {
  seed: string;
  /** sides[0] is the player's XI. */
  sides: Side[];
  groups: { ties: Tie[]; table: Row[] }[];
  /** Round of 16, quarter-finals, semi-finals, final. */
  rounds: Tie[][];
  /** Stage reached by sides[0]: 0 group, 1 last 16, 2 quarter, 3 semi, 4 final lost, 5 winner. */
  reached: number;
  champion: number;
  /** Goals by player name for the player's XI. */
  scorers: { name: string; goals: number }[];
}

const strength = (s: Side) => s.attack + s.defence;

export function playCup(seed: string, me: Side): Cup {
  const rng = rngFor(seed, "cup");
  // One era per nation, the great ones likelier; then the 31 strongest-leaning entries.
  const byNation = new Map<string, string[]>();
  for (const e of ALL_CLUB_ERAS) if (e.kind === "nation") byNation.set(e.clubId, [...(byNation.get(e.clubId) ?? []), e.id]);
  const entrants = [...byNation.values()].map((ids) => {
    const sides = ids.map(eraSide);
    return sides[rng.weightedIndex(sides.map((s) => Math.exp((strength(s) - 170) / 5)))]!;
  });
  const field = entrants
    .map((s) => ({ s, key: -Math.log(1 - rng.next()) / Math.exp((strength(s) - 170) / 14) }))
    .sort((a, b) => a.key - b.key)
    .slice(0, 31)
    .map((x) => x.s);
  const sides = [me, ...field];

  // Four pots by strength, one side from each pot per group.
  const order = sides.map((_, i) => i).sort((a, b) => strength(sides[b]!) - strength(sides[a]!));
  const pots = [0, 1, 2, 3].map((k) => rng.shuffle(order.slice(k * 8, k * 8 + 8)));
  const goalsOfMe = new Map<string, number>();
  const play = (a: number, b: number, knockout: boolean): Tie => {
    const match = playMatch(sides[a]!, sides[b]!, rng, knockout);
    if (a === 0 || b === 0) for (const g of match.goals) if ((g.side === 0 ? a : b) === 0) goalsOfMe.set(g.scorer, (goalsOfMe.get(g.scorer) ?? 0) + 1);
    return { a, b, match };
  };

  const groups = Array.from({ length: 8 }, (_, g) => {
    const t = pots.map((p) => p[g]!);
    const ties = ([[0, 1], [2, 3], [0, 2], [3, 1], [3, 0], [1, 2]] as const).map(([x, y]) => play(t[x]!, t[y]!, false));
    const table = t.map((team): Row => {
      const row: Row = { team, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 };
      for (const { a, b, match } of ties) {
        if (a !== team && b !== team) continue;
        const [f, c] = a === team ? match.score : [match.score[1], match.score[0]];
        row.gf += f;
        row.ga += c;
        if (f > c) row.w++;
        else if (f === c) row.d++;
        else row.l++;
      }
      row.pts = row.w * 3 + row.d;
      return row;
    });
    table.sort((p, q) => q.pts - p.pts || q.gf - q.ga - (p.gf - p.ga) || q.gf - p.gf || strength(sides[q.team]!) - strength(sides[p.team]!));
    return { ties, table };
  });

  // A1–B2, C1–D2… on one half; B1–A2, D1–C2… on the other, so group rivals can only meet again in the final.
  const first = (g: number) => groups[g]!.table[0]!.team;
  const second = (g: number) => groups[g]!.table[1]!.team;
  let alive = [first(0), second(1), first(2), second(3), first(4), second(5), first(6), second(7), first(1), second(0), first(3), second(2), first(5), second(4), first(7), second(6)];
  const rounds: Tie[][] = [];
  while (alive.length > 1) {
    const ties: Tie[] = [];
    for (let i = 0; i < alive.length; i += 2) ties.push(play(alive[i]!, alive[i + 1]!, true));
    rounds.push(ties);
    alive = ties.map((t) => (t.match.winner === 0 ? t.a : t.b));
  }
  let reached = 0;
  rounds.forEach((ties, i) => {
    const mine = ties.find((t) => t.a === 0 || t.b === 0);
    if (mine) reached = i + 1 + (i === 3 && (mine.match.winner === 0 ? mine.a : mine.b) === 0 ? 1 : 0);
  });
  const scorers = [...goalsOfMe].map(([name, goals]) => ({ name, goals })).sort((a, b) => b.goals - a.goals || a.name.localeCompare(b.name));
  return { seed, sides, groups, rounds, reached, champion: alive[0]!, scorers };
}

export const cupTeamId = (s: Side) => (s.id === "me" ? null : getClubEra(s.id).clubId);
