/** THE THREAD — link two players through the sides they shared. Fewest links wins. */
import { rngFor } from "@/engine";
import { allPersons, erasOf, getPerson, squadOf, type Person } from "./world";

export interface ThreadPuzzle {
  from: string;
  to: string;
  /** Fewest links possible (one link = one shared side). */
  par: number;
}

/** Links needed from `from` to everyone reachable. */
export function distancesFrom(from: string): Map<string, number> {
  const dist = new Map([[from, 0]]);
  const seenEras = new Set<string>();
  let frontier = [from];
  while (frontier.length) {
    const next: string[] = [];
    for (const id of frontier) {
      const d = dist.get(id)! + 1;
      for (const v of getPerson(id).versions) {
        const era = v.slice(0, v.indexOf(":"));
        if (seenEras.has(era)) continue;
        seenEras.add(era);
        for (const mate of squadOf(era)) {
          if (dist.has(mate)) continue;
          dist.set(mate, d);
          next.push(mate);
        }
      }
    }
    frontier = next;
  }
  return dist;
}

let stars: Person[] | null = null;
/** Well-known players with at least two sides: fair start and finish points. */
const starPool = () => (stars ??= allPersons().filter((p) => p.peak >= 90 && p.versions.length >= 2));

export function threadPuzzle(seed: string): ThreadPuzzle {
  const rng = rngFor(seed, "thread");
  for (;;) {
    const from = rng.pick(starPool());
    const dist = distancesFrom(from.id);
    const want = rng.next() < 0.6 ? 3 : 4;
    const targets = starPool().filter((p) => dist.get(p.id) === want);
    if (targets.length) return { from: from.id, to: rng.pick(targets).id, par: want };
  }
}

/** A side on a shortest path from `at` to `to` (the hint). */
export function threadHint(at: string, to: string): string | null {
  const dist = distancesFrom(to);
  const here = dist.get(at);
  if (!here) return null;
  for (const e of erasOf(getPerson(at))) if (squadOf(e.id).some((m) => dist.get(m) === here - 1)) return e.id;
  return null;
}

/** One full shortest answer, for the end screen: person, side, person, side… person. */
export function threadAnswer(p: ThreadPuzzle): { person: string; via: string | null }[] {
  const dist = distancesFrom(p.to);
  const out: { person: string; via: string | null }[] = [{ person: p.from, via: null }];
  let at = p.from;
  while (at !== p.to) {
    const here = dist.get(at)!;
    let step: { person: string; via: string } | null = null;
    for (const e of erasOf(getPerson(at))) {
      const mates = squadOf(e.id).filter((m) => dist.get(m) === here - 1);
      if (!mates.length) continue;
      const best = mates.reduce((a, b) => (getPerson(b).peak > getPerson(a).peak ? b : a));
      if (!step || getPerson(best).peak > getPerson(step.person).peak) step = { person: best, via: e.id };
    }
    out.push(step!);
    at = step!.person;
  }
  return out;
}
