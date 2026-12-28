/**
 * PAR OF THE DRAW — the best XI that was findable among the offers this player actually saw, and how
 * close the drafted one came. A local search (every single change, then every pair that shares the
 * gain, from a few starts); the answer is "at least this good", and the wording says so.
 */
import type { DraftState, PlayerEra } from "@/types";
import { getPlayerEra } from "@/data";
import { atOnce } from "@/shell/slices";
import { expectedSeason, formationOf, getFormation, lineupPlayers, offerOfRound, optimalArrangement, rateLineup, rngFor, teamIndices } from "@/engine";

export interface Par {
  /** Expected points of the best findable XI and of the drafted one. */
  best: number;
  yours: number;
  /** 0–100. */
  share: number;
  lineup: PlayerEra[];
  /** Rounds where the best XI differs from the pick. */
  changed: number;
}

export const parOfDraw = (draft: DraftState): Par => atOnce(parSteps(draft));

/** The search itself, one round at a time (see shell/slices.ts). */
export function* parSteps(draft: DraftState): Generator<undefined, Par> {
  const formation = getFormation(formationOf(draft));
  const offers = draft.picks.map((_, r) => (offerOfRound(draft, r)?.options ?? []).map(getPlayerEra));
  const mine = draft.picks.map((p, r) => Math.max(0, offers[r]!.findIndex((o) => o.id === p.playerEraId)));
  const value = (choice: number[]) => {
    const xi = optimalArrangement(choice.map((c, r) => offers[r]![c]!), formation);
    const { attack, defence } = teamIndices(rateLineup(xi, formation, draft.config.engineVersion));
    return attack + defence;
  };
  const climb = function* (start: number[]) {
    const at = start.slice();
    let v = value(at);
    for (let moved = true; moved; ) {
      moved = false;
      for (let r = 0; r < at.length; r++) {
        const keep = at[r]!;
        let bestOption = keep;
        for (let o = 0; o < offers[r]!.length; o++) {
          if (o === keep) continue;
          at[r] = o;
          const nv = value(at);
          if (nv > v + 1e-9) {
            v = nv;
            bestOption = o;
            moved = true;
          }
        }
        at[r] = bestOption;
        yield;
      }
    }
    return { at, v };
  };
  const rng = rngFor(draft.config.seed, "par");
  let top = yield* climb(mine);
  for (let k = 0; k < 6; k++) {
    // Restart from the best XI so far with four rounds reshuffled.
    const start = top.at.slice();
    for (let j = 0; j < 4; j++) {
      const r = rng.int(start.length);
      start[r] = rng.int(offers[r]!.length);
    }
    const next = yield* climb(start);
    if (next.v > top.v) top = next;
  }
  const season = (xi: readonly (PlayerEra | null)[]) => expectedSeason(rateLineup(xi, formation, draft.config.engineVersion), draft.config.seed, draft.config.engineVersion).expected;
  const lineup = optimalArrangement(top.at.map((c, r) => offers[r]![c]!), formation);
  const yours = season(lineupPlayers(draft));
  const best = Math.max(yours, season(lineup));
  return { best, yours, share: Math.round((yours / best) * 100), lineup, changed: top.at.filter((c, r) => c !== mine[r]).length };
}
