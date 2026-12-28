/**
 * YOUR DOUBLE — a rival that learned to draft by watching you.
 *
 * Every finished run on this device replays from its own link, so each past offer is known again with the choice
 * made. A small preference model (conditional logit: which of these four, given what they bring) is fitted to those
 * choices, right here: nothing leaves the device and no outside data is involved. The double then drafts a fresh
 * draw the way you would, and its run becomes an ordinary challenge.
 */
import type { DraftConfig, DraftState } from "@/types";
import { getPlayerEra, playerEraIdsOf } from "@/data";
import { ENGINE_VERSION, buildChallengePayload, createDraft, currentOffer, decodeChallenge, encodeChallenge, formationOf, getFormation, isDraftComplete, lineupPlayers, pickOption, rateLineup, runSeason } from "@/engine";

export const TRAITS = ["rating", "fit", "place", "attack", "pace", "fame"] as const;
export type Trait = (typeof TRAITS)[number];
/** One offer: what each option brings on every trait (centred on the offer), and the option taken. */
export interface Choice {
  x: number[][];
  taken: number;
}
/** Before seeing anyone play: ratings, then a role that is free, then cohesion. */
const PRIOR = [0.9, 0.5, 0.8, 0, 0, 0];
export const MIN_GAMES = 3;
export const MAX_GAMES = 24;

export function describeOffer(s: DraftState): number[][] {
  const f = getFormation(formationOf(s));
  const v = s.config.engineVersion;
  const before = rateLineup(lineupPlayers(s), f, v);
  const rows = currentOffer(s)!.options.map((id, i) => {
    const p = getPlayerEra(id);
    const after = rateLineup(lineupPlayers(pickOption(s, i).state), f, v);
    return [
      p.overall / 5,
      (after.fit - before.fit) / 10,
      -(after.outOfPosition - before.outOfPosition),
      ((p.finishing + p.creation) / 2 - p.defence) / 30,
      p.pace / 12,
      Math.min(6, playerEraIdsOf(p.playerId).length) / 2.5,
    ];
  });
  const mean = TRAITS.map((_, k) => rows.reduce((a, r) => a + r[k]!, 0) / rows.length);
  return rows.map((r) => r.map((a, k) => a - mean[k]!));
}

const score = (w: readonly number[], x: readonly number[]) => x.reduce((a, v, k) => a + v * w[k]!, 0);
export function favourite(w: readonly number[], x: readonly number[][]): number {
  let best = 0;
  x.forEach((r, i) => {
    if (score(w, r) > score(w, x[best]!) + 1e-9) best = i;
  });
  return best;
}

/** Fits the weights by plain gradient ascent, pulled gently towards the prior so that few games never make wild claims. */
export function learn(choices: readonly Choice[], pull = 4): number[] {
  const w = [...PRIOR];
  const n = choices.length + pull;
  for (let step = 0; step < 260; step++) {
    const grad = w.map((v, k) => pull * (PRIOR[k]! - v));
    for (const c of choices) {
      const e = c.x.map((r) => Math.exp(Math.min(30, score(w, r))));
      const total = e.reduce((a, b) => a + b, 0);
      for (let k = 0; k < w.length; k++) {
        let expected = 0;
        for (let i = 0; i < c.x.length; i++) expected += (e[i]! / total) * c.x[i]![k]!;
        grad[k]! += c.x[c.taken]![k]! - expected;
      }
    }
    const rate = 1.2 / (1 + step / 120);
    for (let k = 0; k < w.length; k++) w[k]! += (rate * grad[k]!) / n;
  }
  return w;
}

/** The choices of one finished run, rebuilt from its link. Null when the link no longer replays. */
export function choicesOf(token: string): Choice[] | null {
  const d = decodeChallenge(token);
  if (!d.ok) return null;
  const done = d.challenge.creatorState;
  let s = createDraft(done.config);
  const out: Choice[] = [];
  try {
    for (let r = 0; r < done.picks.length; r++) {
      if (done.rerollRound === r) return out.length ? out : null; // the offers after a re-roll are read from the run itself
      const taken = done.picks[r]!.optionIndex;
      out.push({ x: describeOffer(s), taken });
      s = pickOption(s, taken).state;
    }
  } catch {
    return out.length ? out : null;
  }
  return out;
}

export interface Double {
  weights: number[];
  games: number;
  choices: number;
  /** Share of your choices it calls right on runs it was not shown, 0–100; null below four runs. */
  accuracy: number | null;
  /** The same for someone picking at random. */
  chance: number;
}

export function meetDouble(runs: readonly Choice[][]): Double | null {
  if (runs.length < MIN_GAMES) return null;
  const all = runs.flat();
  let accuracy: number | null = null;
  if (runs.length >= 4) {
    const folds = Math.min(5, runs.length);
    let right = 0;
    for (let f = 0; f < folds; f++) {
      const w = learn(runs.filter((_, i) => i % folds !== f).flat());
      for (const c of runs.filter((_, i) => i % folds === f).flat()) if (favourite(w, c.x) === c.taken) right++;
    }
    accuracy = Math.round((100 * right) / all.length);
  }
  return { weights: learn(all), games: runs.length, choices: all.length, accuracy, chance: Math.round(all.reduce((a, c) => a + 100 / c.x.length, 0) / all.length) };
}

/** The double drafts this draw as you would, plays its season, and signs the challenge. */
export function doubleRun(weights: readonly number[], config: Omit<DraftConfig, "engineVersion">, name: string): string {
  let s = createDraft({ ...config, engineVersion: ENGINE_VERSION });
  while (!isDraftComplete(s)) s = pickOption(s, favourite(weights, describeOffer(s))).state;
  return encodeChallenge(buildChallengePayload(s, runSeason(s), name));
}
