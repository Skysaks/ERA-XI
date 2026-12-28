/**
 * EXTRA TIME — the dataset seen as a web of people and dressing rooms.
 *
 * The draft engine only needs "player versions"; the extra games need persons: who shared a side with
 * whom, and when. Six spellings in the dataset cover two different men. Their ids can't change (old
 * challenge links replay on them), so they are told apart here.
 */
import type { ClubEra, PlayerEra, Position } from "@/types";
import { ALL_CLUB_ERAS, getClub, getClubEra, getPlayerEra, nationOf, playerIdOf, rootEraId } from "@/data";
import { POSITION_LINE } from "@/engine";

const NAMESAKES: Record<string, string> = {
  "dortmund-1995:julio-cesar": "julio-cesar-silva",
  "atletico-1995:toni": "toni-munoz",
  "leipzig-2016:poulsen": "yussuf-poulsen",
  "sao-paulo-2005:danilo": "danilo-gabriel-de-andrade",
  "atletico-2008:perea": "luis-amaranto-perea",
  "fiorentina-2007:vargas": "juan-manuel-vargas",
};

export interface Person {
  id: string;
  name: string;
  /** PlayerEra ids, oldest first. */
  versions: string[];
  /** Best rating across versions. */
  peak: number;
  position: Position;
}

export const personIdOf = (playerEraId: string): string => NAMESAKES[`${rootEraId(playerEraId.slice(0, playerEraId.indexOf(":")))}:${playerIdOf(playerEraId)}`] ?? playerIdOf(playerEraId);

const persons = new Map<string, Person>();
const squads = new Map<string, string[]>();
let built = false;

function build() {
  if (built) return;
  built = true;
  for (const e of [...ALL_CLUB_ERAS].sort((a, b) => a.startYear - b.startYear || a.endYear - b.endYear || a.id.localeCompare(b.id))) {
    const members: string[] = [];
    for (const vid of e.playerEraIds) {
      const p = getPlayerEra(vid);
      const id = personIdOf(vid);
      members.push(id);
      const known = persons.get(id);
      if (!known) persons.set(id, { id, name: p.name, versions: [vid], peak: p.overall, position: p.positions[0]! });
      else {
        known.versions.push(vid);
        if (p.overall > known.peak) {
          known.peak = p.overall;
          known.position = p.positions[0]!;
        }
      }
    }
    squads.set(e.id, members);
  }
}

/** Reads the squads ahead, one at a time: afterwards the first search answers at once. */
export function* warmPersons(): Generator<undefined, void> {
  if (built) return;
  for (const e of ALL_CLUB_ERAS) {
    getPlayerEra(e.playerEraIds[0]!);
    yield;
  }
}

export function allPersons(): Person[] {
  build();
  return [...persons.values()];
}

export function getPerson(id: string): Person {
  build();
  const p = persons.get(id);
  if (!p) throw new Error(`Unknown person ${id}`);
  return p;
}

export const hasPerson = (id: string): boolean => (build(), persons.has(id));

/** Everyone in a team era's squad. */
export function squadOf(eraId: string): readonly string[] {
  build();
  return squads.get(eraId) ?? [];
}

export const erasOf = (p: Person): ClubEra[] => p.versions.map((v) => getClubEra(getPlayerEra(v).clubEraId));
export const versionsOf = (p: Person): PlayerEra[] => p.versions.map(getPlayerEra);
export const lineOf = (p: Person) => POSITION_LINE[p.position];

/** Nationality of a person (null until the nationality table is loaded). */
export function countryOf(p: Person): string | null {
  // A split namesake has no entry of his own: his team's country is not proof, so nothing is claimed.
  if (Object.values(NAMESAKES).includes(p.id)) return NAMESAKE_COUNTRY[p.id] ?? null;
  return nationOf(p.id)?.code ?? null;
}

const NAMESAKE_COUNTRY: Record<string, string> = {
  "julio-cesar-silva": "BRA",
  "toni-munoz": "ESP",
  "yussuf-poulsen": "DEN",
  "danilo-gabriel-de-andrade": "BRA",
  "luis-amaranto-perea": "COL",
  "juan-manuel-vargas": "PER",
};

export function eraTitle(eraId: string): string {
  const e = getClubEra(eraId);
  return `${getClub(e.clubId).name} ${e.label}`;
}

/** Accent- and case-insensitive text for search. */
export const fold = (s: string): string =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ł/gi, "l")
    .replace(/ø/gi, "o")
    .replace(/đ/gi, "d")
    .replace(/ß/g, "ss")
    .replace(/æ/gi, "ae")
    .replace(/ı/g, "i")
    .toLowerCase();

/** Search: names starting with the query first, then word starts, then anywhere; the famous first. */
export function rankBy<T>(items: readonly T[], query: string, text: (x: T) => string, weight: (x: T) => number, limit: number): T[] {
  const q = fold(query).trim();
  if (!q) return [];
  const hits: { x: T; s: number; w: number }[] = [];
  for (const x of items) {
    const s = fold(text(x));
    const at = s.indexOf(q);
    if (at < 0) continue;
    const score = at === 0 ? 0 : /[\s\-'.]/.test(s[at - 1]!) ? 1 : 2;
    hits.push({ x, s: score, w: weight(x) });
  }
  return hits.sort((a, b) => a.s - b.s || b.w - a.w).slice(0, limit).map((h) => h.x);
}

export const searchPersons = (query: string, limit = 8): Person[] => rankBy(allPersons(), query, (p) => p.name, (p) => p.peak, limit);
export const searchEras = (query: string, limit = 8): ClubEra[] =>
  rankBy(ALL_CLUB_ERAS, query, (e) => eraTitle(e.id), (e) => -e.startYear / 100 + e.europeanCups.length, limit);
