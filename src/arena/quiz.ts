/** WARM-UP: ten quick questions written by the dataset itself, so every answer can be checked in it. */
import { allFacts, allSides, factOf, rng } from "./facts";
import type { Fact, Random, SideFact } from "./types";

export type Question =
  | { kind: "higher" | "first"; options: string[]; answer: number }
  | { kind: "intruder"; side: string; options: string[]; answer: number }
  | { kind: "mate"; who: string; options: string[]; answer: number }
  | { kind: "side"; who: string[]; options: string[]; answer: number }
  | { kind: "nat"; who: string; options: string[]; answer: number };

export const QUIZ_LENGTH = 10;
export const QUIZ_SECONDS = 12;

const known = (p: Fact) => p.peak >= 87;
const shuffled = (r: Random, right: string, wrong: string[]) => {
  const options = r.shuffle([right, ...wrong]);
  return { options, answer: options.indexOf(right) };
};
const personsIn = (s: SideFact) => [...new Set(s.squad.map((v) => v.person))];

function write(r: Random, kind: Question["kind"], stars: Fact[], sides: SideFact[]): Question | null {
  if (kind === "higher" || kind === "first") {
    const a = r.pick(stars);
    const b = r.pick(stars);
    if (a.id === b.id) return null;
    if (kind === "higher" ? Math.abs(a.peak - b.peak) < 3 : Math.abs(a.from - b.from) < 8) return null;
    const first = kind === "higher" ? a.peak > b.peak : a.from < b.from;
    return { kind, options: [a.id, b.id], answer: first ? 0 : 1 };
  }
  const s = r.pick(sides);
  const squad = personsIn(s);
  const inside = squad.filter((id) => known(factOf(id)!));
  if (inside.length < 4) return null;
  // Same years, same kind of player, never in that dressing room.
  const near = stars.filter((p) => p.from <= s.to + 4 && p.to >= s.from - 4 && !p.teams.has(s.team));
  if (near.length < 6) return null;
  if (kind === "intruder") {
    const out = r.pick(near).id;
    return { kind, side: s.id, ...shuffled(r, out, r.shuffle(inside).slice(0, 3)) };
  }
  if (kind === "mate") {
    const [who, mate] = r.shuffle(inside) as [string, string];
    const mates = new Set(factOf(who)!.versions.flatMap((v) => personsIn(sides.find((x) => x.id === v.side) ?? s)));
    const others = r.shuffle(near).filter((p) => !mates.has(p.id)).slice(0, 3);
    return others.length < 3 ? null : { kind, who, ...shuffled(r, mate, others.map((p) => p.id)) };
  }
  if (kind === "side") {
    const who = r.shuffle(inside).slice(0, 3);
    const others = r.shuffle(sides.filter((x) => x.team !== s.team && x.nation === s.nation && Math.abs(x.from - s.from) < 15 && !who.every((w) => personsIn(x).includes(w)))).slice(0, 3);
    return others.length < 3 ? null : { kind, who, ...shuffled(r, s.id, others.map((x) => x.id)) };
  }
  const p = r.pick(stars);
  if (!p.nat) return null;
  const nats = [...new Set(stars.flatMap((x) => (x.nat && x.nat !== p.nat ? [x.nat] : [])))];
  return { kind: "nat", who: p.id, ...shuffled(r, p.nat, r.shuffle(nats).slice(0, 3)) };
}

export function makeQuiz(seed: string): Question[] {
  const r = rng(`${seed}:quiz`);
  const stars = allFacts().filter((p) => p.peak >= 88);
  // Every side stays in the list: team-mates are looked for in all of them.
  const sides = allSides();
  const order: Question["kind"][] = ["higher", "mate", "nat", "side", "intruder", "first", "mate", "higher", "intruder", "side"];
  const out: Question[] = [];
  const seen = new Set<string>();
  for (const kind of order) {
    for (let guard = 0; guard < 400; guard++) {
      const q = write(r, kind, stars, sides);
      if (!q) continue;
      const sign = JSON.stringify(q.kind === "intruder" ? q.side : q.kind === "mate" || q.kind === "nat" ? q.who : q.options);
      if (seen.has(sign)) continue;
      seen.add(sign);
      out.push(q);
      break;
    }
  }
  return out;
}

/** 100 for a right answer, up to 50 more for a quick one. */
export const quizPoints = (right: boolean, secondsLeft: number) => (right ? 100 + Math.round((50 * Math.max(0, secondsLeft)) / QUIZ_SECONDS) : 0);
