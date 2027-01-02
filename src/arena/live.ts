/**
 * LIVE MATCH, football. The chances of a goal are the ones of the match engine (games/match.ts), spread over the
 * ninety minutes; what you order from the touchline, tiredness and changes move them.
 */
import type { FormationId, PlayerEra } from "@/types";
import { getClub, getClubEra, getPlayerEra } from "@/data";
import { assessSlot, getFormation, rngFor, type Rng } from "@/engine";
import { bestXI, lambdasOf, sideFrom, type Side } from "@/games/match";
import { eraMetaOf } from "@/knowledge/eraContext";
import { allSides } from "./facts";
import type { Beat, BenchMove, Decision, Leader, LiveEvent, LiveGame, LiveStats, LiveTeam, Tick } from "./liveTypes";

/** own = chances created, opp = chances allowed, cost = energy a minute. */
const TACTICS = {
  balance: { own: 1, opp: 1, cost: 0.55 },
  attack: { own: 1.28, opp: 1.3, cost: 0.75 },
  press: { own: 1.16, opp: 0.94, cost: 1.35 },
  hold: { own: 0.68, opp: 0.66, cost: 0.4 },
} as const;
type Tactic = keyof typeof TACTICS;
const PENALTIES = 0.0016;
const PEN_GOALS = PENALTIES * 90 * 0.77;
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

/** Only the styles documented for a coach's side, and only sides with a single coach. */
const METHOD: Record<string, Tactic> = { pressing: "press", "total-football": "press", possession: "balance", flair: "attack", "wing-play": "attack", direct: "attack", counter: "hold", catenaccio: "hold", defensive: "hold" };
export function leadersFor(seed: string, _home?: LiveSetup): Leader[] {
  const rng = rngFor(seed, "leaders");
  const out: Leader[] = [];
  for (const s of rng.shuffle(allSides())) {
    const m = eraMetaOf(s.id);
    const tactic = m?.style && m.coach.length === 1 ? METHOD[m.style] : undefined;
    if (!m || !tactic || out.some((l) => l.tactic === tactic || l.name === m.coach[0])) continue;
    out.push({ id: s.id, name: m.coach[0]!, side: s.id, tactic });
    if (out.length === 3) break;
  }
  return out;
}

export interface LiveSetup {
  side: Side;
  name: string;
  color: string;
  bench: PlayerEra[];
}
/** A side of the dataset, with the rest of its squad on the bench. */
export function setupOf(side: Side, name: string): LiveSetup {
  if (side.id === "me" || side.id.startsWith("m")) return { side, name, color: side.id === "me" ? "#d9ff43" : "#f1efe7", bench: freshLegs(side.lineup) };
  const e = getClubEra(side.id);
  const on = new Set(side.lineup.map((p) => p.id));
  return { side, name, color: getClub(e.clubId).color, bench: e.playerEraIds.filter((id) => !on.has(id)).map(getPlayerEra).sort((a, b) => b.overall - a.overall).slice(0, 7) };
}
/** A drafted XI has no squad: one team-mate of five of its players sits on the bench. */
function freshLegs(lineup: readonly PlayerEra[]): PlayerEra[] {
  const people = new Set(lineup.map((p) => p.playerId));
  const out: PlayerEra[] = [];
  for (const p of lineup) {
    if (out.length === 6) break;
    const best = getClubEra(p.clubEraId).playerEraIds.map(getPlayerEra).filter((x) => !people.has(x.playerId) && x.positions[0] !== "GK").sort((a, b) => b.overall - a.overall)[out.length % 3];
    if (!best) continue;
    people.add(best.playerId);
    out.push(best);
  }
  return out;
}

const SHOOT: Record<string, number> = { GK: 0, CB: 0.5, LB: 0.4, RB: 0.4, LWB: 0.6, RWB: 0.6, DM: 0.6, CM: 1.2, AM: 2.4, LM: 1.6, RM: 1.6, LW: 3, RW: 3, ST: 4.6 };

class Football implements LiveGame {
  readonly length = 90;
  readonly tactics = ["balance", "attack", "press", "hold"];
  minute = 0;
  score: [number, number] = [0, 0];
  energy: [number, number] = [100, 100];
  events: LiveEvent[] = [];
  momentum: number[] = [];
  stats: LiveStats = { possession: [0, 0], shots: [0, 0], threat: [0, 0] };
  decision: Decision | null = null;
  subsLeft = 3;
  private rng: Rng;
  private sides: [Side, Side];
  private benches: [PlayerEra[], PlayerEra[]];
  private wave = 0;
  private penalty: { kicker: number } | null = null;

  constructor(
    private readonly setup: readonly [LiveSetup, LiveSetup],
    seed: string,
    private readonly method: string | null,
  ) {
    this.rng = rngFor(seed, "live");
    this.sides = [setup[0].side, setup[1].side];
    this.benches = [[...setup[0].bench], [...setup[1].bench]];
  }

  teams(): [LiveTeam, LiveTeam] {
    return [0, 1].map((s) => ({
      name: this.setup[s]!.name,
      color: this.setup[s]!.color,
      players: this.sides[s]!.lineup.map((p, i) => ({ key: p.id, name: p.shortName, n: getFormation(this.sides[s]!.formation).slots[i]!.position })),
    })) as [LiveTeam, LiveTeam];
  }

  at(side: 0 | 1, i: number, ball: { x: number; y: number }, attacking: boolean) {
    const slot = getFormation(this.sides[side]!.formation).slots[i]!;
    const by = side ? 100 - ball.y : ball.y;
    const bx = side ? 100 - ball.x : ball.x;
    const y = slot.position === "GK" ? 3 + by * 0.1 : clamp(slot.y * 0.56 + by * 0.42 + (attacking ? 5 : -11), 9, 94);
    // Without the ball the block closes towards the middle.
    const wide = attacking ? slot.x : 50 + (slot.x - 50) * 0.84;
    const x = clamp(wide + (bx - wide) * (slot.position === "GK" ? 0.08 : 0.16), 4, 96);
    return side ? { x: 100 - x, y: 100 - y } : { x, y };
  }

  /** The other bench reacts to the score like anyone would. */
  private rival(): Tactic {
    const d = this.score[1] - this.score[0];
    return this.minute > 62 && d < 0 ? "attack" : this.minute > 74 && d > 0 ? "hold" : "balance";
  }

  tick(tactic: string): Tick {
    const beats: Beat[] = [];
    const events: LiveEvent[] = [];
    if (this.decision || this.done()) return { minute: this.minute, beats, events };
    this.minute++;
    const order = TACTICS[tactic as Tactic] ?? TACTICS.balance;
    const mine = tactic === this.method ? { own: order.own * 1.06, opp: order.opp * 0.96, cost: order.cost * 0.7 } : order;
    const theirs = TACTICS[this.rival()];
    this.energy = [clamp(this.energy[0] - mine.cost, 5, 100), clamp(this.energy[1] - theirs.cost, 5, 100)];
    // The three rival changes of a normal match, at the usual times.
    if ([60, 70, 79].includes(this.minute)) this.rivalChange(events);
    const legs = (s: 0 | 1) => 0.9 + 0.1 * clamp(this.energy[s] / 60, 0, 1);
    const [l0, l1] = lambdasOf(...this.sides);
    const lam: [number, number] = [Math.max(0.05, l0 - PEN_GOALS) * mine.own * theirs.opp * legs(0) * (2 - legs(1)), Math.max(0.05, l1 - PEN_GOALS) * theirs.own * mine.opp * legs(1) * (2 - legs(0))];
    this.wave = clamp(this.wave * 0.82 + (this.rng.next() - 0.5) * 0.5 + 0.12 * Math.log(lam[0] / lam[1]), -1, 1);

    let chance: 0 | 1 | null = null;
    for (const s of (this.rng.next() < 0.5 ? [0, 1] : [1, 0]) as (0 | 1)[]) {
      if (this.rng.next() < PENALTIES) {
        this.award(s, beats);
        this.momentum.push(this.wave);
        return { minute: this.minute, beats, events };
      }
      if (this.rng.next() < 0.07 + 0.05 * lam[s]) {
        chance = s;
        break;
      }
    }
    const poss: 0 | 1 = chance ?? (this.rng.next() < 0.5 + 0.28 * this.wave ? 0 : 1);
    this.stats.possession[poss]++;
    const last = this.build(beats, poss, chance !== null);
    if (chance !== null) {
      const s = chance;
      const slots = getFormation(this.sides[s]!.formation).slots;
      const from = this.sides[s]!.lineup;
      const i = this.rng.weightedIndex(from.map((p, k) => (k === last ? 0 : SHOOT[slots[k]!.position]! * Math.pow(Math.max(1, p.finishing - 40) / 40, 2))));
      const spot = { x: clamp(50 + (this.rng.next() - 0.5) * 44, 22, 78), y: 80 + this.rng.next() * 11 };
      const at = s ? { x: 100 - spot.x, y: 100 - spot.y } : spot;
      beats.push({ side: s, who: i, ...at, how: "pass" });
      const p = lam[s] / 90 / (0.07 + 0.05 * lam[s]);
      this.stats.shots[s]++;
      this.stats.threat[s] += p;
      const goal = this.rng.next() < p;
      const miss = this.rng.next();
      const wide = 42 + (this.rng.next() < 0.5 ? -9 : 25);
      const tx = goal ? 46 + this.rng.next() * 8 : miss < 0.45 ? 47 + this.rng.next() * 6 : miss < 0.52 ? 44.6 : wide;
      beats.push({ side: s, who: i, x: s ? 100 - tx : tx, y: s ? 0.5 : 99.5, how: "shot" });
      const keeper = this.sides[1 - s]!.lineup[0]!.shortName;
      const who = from[i]!.shortName;
      if (goal) {
        this.score[s]++;
        events.push({ minute: this.minute, side: s, say: `goal.${this.rng.int(4)}`, who, other: from[last]?.shortName, points: 1, big: true });
      } else events.push({ minute: this.minute, side: s, say: miss < 0.45 ? `save.${this.rng.int(3)}` : miss < 0.52 ? "post" : `wide.${this.rng.int(3)}`, who, other: keeper, points: 0, big: false });
    }
    this.momentum.push(this.wave);
    this.events.push(...events);
    return { minute: this.minute, beats, events };
  }

  /** A few passes that go somewhere. Returns the last man on the ball. */
  private build(beats: Beat[], s: 0 | 1, dangerous: boolean): number {
    const slots = getFormation(this.sides[s]!.formation).slots;
    const n = dangerous ? 4 : 3 + this.rng.int(2);
    let ball = { x: 30 + this.rng.int(40), y: dangerous ? 38 : 24 + this.rng.int(26) };
    let who = 1 + this.rng.int(slots.length - 1);
    for (let k = 0; k < n; k++) {
      const frame = (i: number) => {
        const a = this.at(s, i, s ? { x: 100 - ball.x, y: 100 - ball.y } : ball, true);
        return s ? { x: 100 - a.x, y: 100 - a.y } : a;
      };
      const next = this.rng.weightedIndex(
        slots.map((slot, i) => {
          if (i === who || slot.position === "GK") return 0;
          const a = frame(i);
          const d = Math.hypot(a.x - ball.x, a.y - ball.y);
          return Math.exp(-Math.abs(d - 24) / 14) * (a.y > ball.y ? (dangerous ? 3 : 1.7) : 0.7);
        }),
      );
      who = next;
      const a = frame(who);
      ball = { x: clamp(a.x + (this.rng.next() - 0.5) * 6, 4, 96), y: clamp(a.y + (dangerous ? 7 : 3), 6, 88) };
      beats.push({ side: s, who, x: s ? 100 - ball.x : ball.x, y: s ? 100 - ball.y : ball.y, how: this.rng.next() < 0.3 ? "run" : "pass" });
    }
    return who;
  }

  private award(s: 0 | 1, beats: Beat[]) {
    const lineup = this.sides[s]!.lineup;
    const kicker = lineup.reduce((best, p, i) => (p.finishing > lineup[best]!.finishing ? i : best), 0);
    this.build(beats, s, true);
    beats.push({ side: s, who: kicker, x: 50, y: s ? 11 : 89, how: "pass" });
    this.penalty = { kicker };
    this.decision = { ask: s ? "pen.face" : "pen.take", who: lineup[kicker]!.shortName, options: ["left", "middle", "right"] };
    this.stats.shots[s]++;
    this.stats.threat[s] += 0.77;
    this.penSide = s;
  }
  private penSide: 0 | 1 = 0;

  /** You take it, or you send your keeper one way. */
  decide(option: string): Tick {
    if (!this.decision || !this.penalty) return { minute: this.minute, beats: [], events: [] };
    const s = this.penSide;
    const ways = this.decision.options;
    const other = ways[this.rng.weightedIndex([0.42, 0.16, 0.42])]!;
    const [shot, dive] = s === 0 ? [option, other] : [other, option];
    const scored = this.rng.next() < (shot === dive ? (shot === "middle" ? 0.25 : 0.5) : 0.92);
    const who = this.sides[s]!.lineup[this.penalty.kicker]!.shortName;
    const keeper = this.sides[1 - s]!.lineup[0]!.shortName;
    const tx = shot === "left" ? 46.5 : shot === "right" ? 53.5 : 50;
    const beats: Beat[] = [{ side: s, who: this.penalty.kicker, x: 50, y: s ? 11 : 89, how: "pass" }, { side: s, who: this.penalty.kicker, x: tx, y: s ? 0.5 : 99.5, how: "shot" }];
    if (scored) this.score[s]++;
    const e: LiveEvent = { minute: this.minute, side: s, say: scored ? "pen.in" : "pen.out", who, other: keeper, points: scored ? 1 : 0, big: true };
    this.events.push(e);
    this.decision = null;
    this.penalty = null;
    return { minute: this.minute, beats, events: [e] };
  }

  /** For each man on the bench, the change that suits the side best. */
  bench(): BenchMove[] {
    return this.movesFor(0);
  }
  private movesFor(s: 0 | 1): BenchMove[] {
    const side = this.sides[s]!;
    const slots = getFormation(side.formation).slots;
    const level = side.attack + side.defence;
    return this.benches[s]!.flatMap((p) => {
      const found: BenchMove[] = [];
      side.lineup.forEach((off, i) => {
        if ((slots[i]!.position === "GK") !== (p.positions[0] === "GK")) return;
        if (assessSlot(p, slots[i]!.position).rating < p.overall - 8) return;
        const next = sideFrom(side.id, side.lineup.map((x, k) => (k === i ? p : x)), side.formation);
        // Fresh legs are worth something too.
        const gain = next.attack + next.defence - level + (100 - this.energy[s]) * 0.035;
        found.push({ on: p.id, onName: p.shortName, slot: i, offName: off.shortName, gain });
      });
      return found.sort((a, b) => b.gain - a.gain).slice(0, 1);
    }).sort((a, b) => b.gain - a.gain);
  }
  substitute(m: BenchMove): void {
    if (this.subsLeft <= 0) return;
    this.subsLeft--;
    this.change(0, m);
  }
  private change(s: 0 | 1, m: BenchMove) {
    const side = this.sides[s]!;
    const on = getPlayerEra(m.on);
    this.benches[s] = this.benches[s]!.filter((p) => p.id !== m.on);
    this.sides[s] = sideFrom(side.id, side.lineup.map((x, k) => (k === m.slot ? on : x)), side.formation);
    this.energy[s] = clamp(this.energy[s] + 7, 0, 100);
    this.events.push({ minute: this.minute, side: s, say: "sub", who: m.onName, other: m.offName, points: 0, big: false });
  }
  private rivalChange(events: LiveEvent[]) {
    const m = this.movesFor(1)[0];
    if (!m || m.gain <= 0) return;
    this.change(1, m);
    events.push(this.events.pop()!);
  }
  done() {
    return this.minute >= this.length && !this.decision;
  }
}

export const newLive = (a: LiveSetup, b: LiveSetup, seed: string, method: string | null = null): LiveGame => new Football([a, b], seed, method);
/** Eleven players bought at the auction, at their best in the auction's shape. */
export const auctionSide = (m: number, keys: readonly string[]): Side => sideFrom(m === 0 ? "me" : `m${m}`, bestXI(keys.map(getPlayerEra), "433" as FormationId), "433");
