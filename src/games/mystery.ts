/** MYSTERY CAREER — name the player from what each wrong guess gives away. */
import { rngFor } from "@/engine";
import { getClubEra } from "@/data";
import { allPersons, countryOf, erasOf, lineOf, type Person } from "./world";

export const MYSTERY_TRIES = 6;

let pool: Person[] | null = null;
const mysteryPool = () => (pool ??= allPersons().filter((p) => p.peak >= 88 && p.versions.length >= 3));

export const mysteryPlayer = (seed: string): Person => rngFor(seed, "mystery").pick(mysteryPool());

/** Sides in the order they are given away: the least telling first, the national team last. */
export function careerClues(p: Person): string[] {
  const rating = new Map(p.versions.map((v) => [v.slice(0, v.indexOf(":")), v]));
  return erasOf(p)
    .map((e) => ({ id: e.id, nation: e.kind === "nation" ? 1 : 0, squad: e.playerEraIds.length, v: rating.get(e.id)! }))
    .sort((a, b) => a.nation - b.nation || b.squad - a.squad || a.id.localeCompare(b.id))
    .map((x) => x.id);
}

export interface Verdict {
  id: string;
  /** Exactly the same / related / no. */
  country: "yes" | "no";
  position: "yes" | "near" | "no";
  /** Did they overlap in time? If not, the mystery player came before or after. */
  period: "yes" | "before" | "after";
  /** Played together / wore the same shirt / never. */
  team: "yes" | "near" | "no";
  /** The mystery player's best rating against the guess. */
  rating: "equal" | "higher" | "lower";
}

export function judge(guess: Person, target: Person): Verdict {
  const g = erasOf(guess);
  const t = erasOf(target);
  const span = (eras: typeof g) => [Math.min(...eras.map((e) => e.startYear)), Math.max(...eras.map((e) => e.endYear))] as const;
  const [g0, g1] = span(g);
  const [t0, t1] = span(t);
  const ids = new Set(t.map((e) => e.id));
  const clubs = new Set(t.map((e) => getClubEra(e.id).clubId));
  return {
    id: guess.id,
    country: countryOf(guess) !== null && countryOf(guess) === countryOf(target) ? "yes" : "no",
    position: guess.position === target.position ? "yes" : lineOf(guess) === lineOf(target) ? "near" : "no",
    period: t1 < g0 ? "before" : t0 > g1 ? "after" : "yes",
    team: g.some((e) => ids.has(e.id)) ? "yes" : g.some((e) => clubs.has(e.clubId)) ? "near" : "no",
    rating: target.peak === guess.peak ? "equal" : target.peak > guess.peak ? "higher" : "lower",
  };
}
