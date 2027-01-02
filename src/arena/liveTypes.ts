/** What a live match hands to the screen: minute after minute, the same shapes for both games. */
export interface LivePlayer {
  key: string;
  name: string;
  /** Shirt shown on the dot. */
  n: string;
}
export interface LiveTeam {
  name: string;
  color: string;
  players: LivePlayer[];
}
/** One touch: who has the ball, where, and how it got there. Coordinates run 0–100, side 0 attacks upwards. */
export interface Beat {
  side: 0 | 1;
  who: number;
  x: number;
  y: number;
  how: "pass" | "run" | "kick" | "shot";
}
export interface LiveEvent {
  minute: number;
  side: 0 | 1;
  /** Key of the sentence in the live texts. */
  say: string;
  who: string;
  other?: string;
  /** Points added to the score. */
  points: number;
  big: boolean;
}
export interface Tick {
  minute: number;
  beats: Beat[];
  events: LiveEvent[];
}
export interface Decision {
  /** Key of the question in the live texts. */
  ask: string;
  who: string;
  options: string[];
}
export interface BenchMove {
  /** Player coming on and the slot he takes. */
  on: string;
  onName: string;
  slot: number;
  offName: string;
  /** Change in the side's level. */
  gain: number;
}
/** Someone who lends you his method: one of your orders costs less and brings more. */
export interface Leader {
  id: string;
  name: string;
  /** Side he comes from, if he is not one of your own. */
  side: string | null;
  tactic: string;
}
export interface LiveStats {
  possession: [number, number];
  shots: [number, number];
  threat: [number, number];
}
export interface LiveGame {
  readonly length: number;
  minute: number;
  score: [number, number];
  energy: [number, number];
  events: LiveEvent[];
  stats: LiveStats;
  /** −1 (side 1 on top) to 1 (side 0), one value per minute. */
  momentum: number[];
  decision: Decision | null;
  subsLeft: number;
  readonly tactics: readonly string[];
  teams(): [LiveTeam, LiveTeam];
  tick(tactic: string): Tick;
  decide(option: string): Tick;
  bench(): BenchMove[];
  substitute(m: BenchMove): void;
  /** Where player `i` of a side stands for a ball at (x, y). */
  at(side: 0 | 1, i: number, ball: { x: number; y: number }, attacking: boolean): { x: number; y: number };
  done(): boolean;
}
