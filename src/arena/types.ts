/** Shapes shared by the Arena games. Each game fills them from its own dataset (facts.ts). */
export interface Version {
  /** Id of the player version in the dataset. */
  key: string;
  person: string;
  name: string;
  short: string;
  side: string;
  rating: number;
  pos: readonly string[];
}
export interface Fact {
  id: string;
  name: string;
  /** Best rating over his versions. */
  peak: number;
  pos: string;
  line: string;
  nat: string | null;
  from: number;
  to: number;
  versions: Version[];
  teams: ReadonlySet<string>;
}
export interface SideFact {
  id: string;
  team: string;
  nation: boolean;
  country: string;
  color: string;
  from: number;
  to: number;
  squad: Version[];
  /** Mean rating of its best starters. */
  strength: number;
}
export interface SlotFact {
  id: string;
  pos: string;
  x: number;
  y: number;
}
export interface Sport {
  size: number;
  minutes: number;
  lines: readonly string[];
  slots: readonly SlotFact[];
  winPoints: number;
  drawPoints: number;
  worldCups: (year: number) => boolean;
  /** Was there a continental cup to win that year? */
  continental: (year: number, continent: string) => boolean;
  firstYear: number;
  /** Enough sides that year for a life to go through it. */
  livable: (clubs: number, nations: number) => boolean;
  /** Answers each square must have, rating of the best known of them, rating of the "rated n+" column, share of grids with a country row, clubs in the draw. */
  grid: { pool: number; min: number; known: number; star: number; countries: number };
}
export interface Random {
  next(): number;
  int(n: number): number;
  pick<T>(items: readonly T[]): T;
  shuffle<T>(items: readonly T[]): T[];
}
