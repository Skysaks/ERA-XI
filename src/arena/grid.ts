/** THE GRID: nine squares, each asking for a player who fits its row and its column. */
import { allFacts, allSides, rng, SPORT } from "./facts";
import type { Fact } from "./types";

export type Criterion = { k: "team"; v: string } | { k: "nat"; v: string } | { k: "line"; v: string } | { k: "decade"; v: number } | { k: "star"; v: number } | { k: "moves"; v: number };
export interface Grid {
  rows: Criterion[];
  cols: Criterion[];
  /** Answers of each square, the best known first. */
  cells: string[][];
}
export const GRID_TRIES = 9;

const inDecade = (from: number, to: number, d: number) => from <= d + 9 && to >= d;

function alone(p: Fact, c: Criterion): boolean {
  switch (c.k) {
    case "team":
      return p.teams.has(c.v);
    case "nat":
      return p.nat === c.v;
    case "line":
      return p.line === c.v;
    case "decade":
      return p.versions.some((v) => covers(v.side, c.v));
    case "star":
      return p.peak >= c.v;
    case "moves":
      return p.teams.size >= c.v;
  }
}

let years: Map<string, { team: string; from: number; to: number }> | null = null;
function sideInfo(id: string) {
  years ??= new Map(allSides().map((s) => [s.id, s]));
  return years.get(id)!;
}
const covers = (side: string, d: number) => {
  const s = sideInfo(side);
  return inDecade(s.from, s.to, d);
};

/** A team and a decade go together: he wore that shirt in that decade, not one and then the other. */
export function fits(p: Fact, a: Criterion, b: Criterion): boolean {
  const team = a.k === "team" ? a : b.k === "team" ? b : null;
  const decade = a.k === "decade" ? a : b.k === "decade" ? b : null;
  if (team && decade) return p.versions.some((v) => sideInfo(v.side).team === team.v && covers(v.side, decade.v));
  return alone(p, a) && alone(p, b);
}

/** How well known he is likely to be: his best rating first, then how often he appears. */
const fame = (p: Fact) => p.peak + Math.min(5, p.versions.length) * 0.4;
const same = (a: Criterion, b: Criterion) => a.k === b.k && a.v === b.v;

let pools: { teams: string[]; nats: string[]; columns: Criterion[]; byTeam: Map<string, Fact[]>; byNat: Map<string, Fact[]> } | null = null;
function pool() {
  if (pools) return pools;
  const byTeam = new Map<string, Fact[]>();
  const byNat = new Map<string, Fact[]>();
  const push = (m: Map<string, Fact[]>, k: string, p: Fact) => void (m.get(k)?.push(p) ?? m.set(k, [p]));
  for (const p of allFacts()) {
    for (const t of p.teams) push(byTeam, t, p);
    if (p.nat) push(byNat, p.nat, p);
  }
  const clubs = new Set(allSides().filter((s) => !s.nation).map((s) => s.team));
  const biggest = (m: Map<string, Fact[]>, n: number) => [...m].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0])).slice(0, n).map((x) => x[0]);
  const teams = biggest(new Map([...byTeam].filter(([t]) => clubs.has(t))), SPORT.grid.pool);
  const nats = biggest(byNat, 16);
  const columns: Criterion[] = [
    ...teams.map((v): Criterion => ({ k: "team", v })),
    ...nats.map((v): Criterion => ({ k: "nat", v })),
    ...SPORT.lines.map((v): Criterion => ({ k: "line", v })),
    ...[1960, 1970, 1980, 1990, 2000, 2010, 2020].map((v): Criterion => ({ k: "decade", v })),
    { k: "star", v: SPORT.grid.star },
    { k: "moves", v: 3 },
  ];
  return (pools = { teams, nats, columns, byTeam, byNat });
}

/** Three rows first, then only columns that have real answers with each of them: never a dead square. */
export function makeGrid(seed: string): Grid {
  const { teams, nats, columns, byTeam, byNat } = pool();
  const { min, known } = SPORT.grid;
  for (let n = 0; ; n++) {
    const r = rng(`${seed}:grid:${n}`);
    const country = r.next() < SPORT.grid.countries ? 1 : 0;
    const rows: Criterion[] = r.shuffle<Criterion>([...r.shuffle(teams).slice(0, 3 - country).map((v): Criterion => ({ k: "team", v })), ...r.shuffle(nats).slice(0, country).map((v): Criterion => ({ k: "nat", v }))]);
    const people = rows.map((c) => (c.k === "team" ? byTeam : byNat).get(c.v as string)!);
    const cols: Criterion[] = [];
    const answers: string[][][] = [];
    // A team or a country is the harder and the better column: they are looked for first, and a grid without any is rare.
    const place = (c: Criterion) => c.k === "team" || c.k === "nat";
    const insist = n < 60 && r.next() < 0.97;
    const mixed = r.shuffle(columns);
    for (const c of [...mixed.filter(place), ...mixed.filter((x) => !place(x))]) {
      if (insist && !place(c) && !cols.some(place)) break;
      // Two places at most, and one of each of the rest.
      if (cols.filter((x) => (place(c) ? place(x) : x.k === c.k)).length > (place(c) ? 1 : 0) || rows.some((x) => same(x, c))) continue;
      const column = rows.map((row, i) => people[i]!.filter((p) => fits(p, row, c)).sort((a, b) => fame(b) - fame(a) || a.id.localeCompare(b.id)));
      // Every square has several answers, one of them well known.
      if (!column.every((cell) => cell.length >= min && cell[0]!.peak >= known)) continue;
      cols.push(c);
      answers.push(column.map((cell) => cell.map((p) => p.id)));
      if (cols.length === 3) break;
    }
    if (cols.length < 3) continue;
    return { rows, cols, cells: rows.flatMap((_, i) => answers.map((column) => column[i]!)) };
  }
}

/** 0 = the first name everyone gives, 100 = the one nobody thinks of. */
export function originality(cell: readonly string[], id: string): number {
  const at = cell.indexOf(id);
  return at < 0 ? 0 : cell.length < 2 ? 100 : Math.round((100 * at) / (cell.length - 1));
}

const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
/** Two players, one grid: the side with three in a row, if there is one. */
export function threeInRow(owner: readonly (0 | 1 | null)[]): { side: 0 | 1; line: number[] } | null {
  for (const line of LINES) {
    const o = owner[line[0]!];
    if (o !== null && o !== undefined && line.every((i) => owner[i] === o)) return { side: o, line };
  }
  return null;
}
