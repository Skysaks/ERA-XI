/** What the Arena games know about ERA XI: persons, sides and years, read once from the dataset. */
import { ALL_CLUB_ERAS, getClub, getPlayerEra } from "@/data";
import { POSITION_LINE, createRng, freshSeed, type Rng } from "@/engine";
import { FORMATIONS } from "@/engine/formation";
import { allPersons, countryOf, personIdOf } from "@/games/world";
import type { Fact, SideFact, SlotFact, Sport, Version } from "./types";

export const SPORT: Sport = {
  size: 11,
  minutes: 90,
  lines: ["GK", "DEF", "MID", "ATT"],
  slots: FORMATIONS["433"].slots.map((s): SlotFact => ({ id: s.id, pos: s.position, x: s.x, y: s.y })),
  winPoints: 3,
  drawPoints: 1,
  worldCups: (y) => y >= 1950 && (y - 1950) % 4 === 0,
  // European Cup since 1956, Copa Libertadores since 1960; elsewhere the cups came later and nothing is claimed.
  continental: (y, c) => (c === "europe" ? y >= 1956 : c === "south" ? y >= 1960 : false),
  firstYear: 1950,
  livable: (clubs) => clubs >= 8,
  grid: { pool: 30, min: 4, known: 88, star: 92, countries: 0.4 },
};

export const rng = (seed: string): Rng => createRng(seed);
export const newSeed = (): string => freshSeed();
export const lineOfPos = (pos: string): string => POSITION_LINE[pos as keyof typeof POSITION_LINE];

let people: Map<string, Fact> | null = null;
let sides: Map<string, SideFact> | null = null;
const versions = new Map<string, Version>();

function build() {
  if (people && sides) return;
  people = new Map();
  sides = new Map();
  const kept: SideFact[] = [];
  for (const e of ALL_CLUB_ERAS) {
    const all = e.playerEraIds.map((key) => {
      const p = getPlayerEra(key);
      const v: Version = { key, person: personIdOf(key), name: p.name, short: p.shortName, side: e.id, rating: p.overall, pos: p.positions };
      versions.set(key, v);
      return v;
    });
    const top = all.map((v) => v.rating).sort((a, b) => b - a).slice(0, SPORT.size);
    const c = getClub(e.clubId);
    kept.push({ id: e.id, team: e.clubId, nation: e.kind === "nation", country: c.country, color: c.color, from: e.startYear, to: e.endYear, squad: all, strength: top.reduce((a, b) => a + b, 0) / top.length });
  }
  for (const s of kept) sides.set(s.id, s);
  for (const p of allPersons()) {
    const vs = p.versions.map((k) => versions.get(k)!);
    const own = vs.map((v) => sides!.get(v.side)!);
    people.set(p.id, {
      id: p.id,
      name: p.name,
      peak: p.peak,
      pos: p.position,
      line: lineOfPos(p.position),
      // Read when asked, and kept once known: the nationality table arrives after the first screen.
      get nat() {
        const nat = countryOf(p);
        if (nat) Object.defineProperty(this, "nat", { value: nat });
        return nat;
      },
      from: Math.min(...own.map((s) => s.from)),
      to: Math.max(...own.map((s) => s.to)),
      versions: vs,
      teams: new Set(own.map((s) => s.team)),
    });
  }
}

export const allFacts = (): Fact[] => (build(), [...people!.values()]);
export const factOf = (id: string): Fact | undefined => (build(), people!.get(id));
export const allSides = (): SideFact[] => (build(), [...sides!.values()]);
export const sideOf = (id: string): SideFact => (build(), sides!.get(id)!);
export const versionOf = (key: string): Version | undefined => (build(), versions.get(key));

/** League, cup and continental matches of a full season. */
export const SEASON_GAMES = 48;
const AMERICAS = new Set(["BRA", "ARG", "URU", "COL", "CHI", "PAR", "PER", "ECU", "BOL", "VEN"]);
const ELSEWHERE = new Set(["MEX", "USA", "EGY", "TUN", "MAR", "ALG", "KSA", "JPN", "KOR"]);
export const continentOf = (country: string): string => (AMERICAS.has(country) ? "south" : ELSEWHERE.has(country) ? country : "europe");
/** Goals a game for a player rated 85. */
export const scoringRate = (pos: string): number => ({ GK: 0, CB: 0.05, LB: 0.04, RB: 0.04, LWB: 0.06, RWB: 0.06, DM: 0.07, CM: 0.13, AM: 0.27, LM: 0.2, RM: 0.2, LW: 0.38, RW: 0.38, ST: 0.58 })[pos] ?? 0.1;

/** Names a club answers to, the French and Spanish ones included. */
export const sideNames = (team: string): string[] => {
  const c = getClub(team);
  return [c.name, ...(c.shortName.length > 3 ? [c.shortName] : []), ...(OTHER_NAMES[team] ?? [])];
};
const OTHER_NAMES: Record<string, string[]> = {
  barcelona: ["Barcelone", "Barça"], psg: ["PSG", "Paris"], marseille: ["OM"], "man-united": ["Man Utd", "Man United", "MU"], "man-city": ["Man City"], juventus: ["Juve"], dortmund: ["BVB"], inter: ["Inter", "Inter Milan"],
  tottenham: ["Spurs"], "ac-milan": ["Milan", "Milan AC"], roma: ["Rome"], napoli: ["Naples", "Nápoles"], sevilla: ["Séville"], valencia: ["Valence"], lyon: ["OL"], porto: ["Oporto"], bayern: ["Munich"], atletico: ["Atlético"],
  genoa: ["Gênes"], lazio: ["Lazio Rome"], psv: ["Eindhoven"], "red-star": ["Étoile rouge", "Estrella Roja"], torino: ["Turin"], fiorentina: ["Florence", "Florencia"],
};
export const versionAttr = (key: string, attr: string): number => getPlayerEra(key)[attr as "pace"] ?? 0;
export { searchPersons } from "@/games/world";
