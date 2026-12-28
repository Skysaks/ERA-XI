import { describe, expect, it } from "vitest";
import { buildChallengePayload, createDraft, currentOffer, decodeChallenge, encodeChallenge, isDraftComplete, pickOption, runSeason } from "@/engine";
import { choicesOf, describeOffer, doubleRun, favourite, meetDouble, type Choice } from "@/games/double";

/** A made-up player with a clear habit: always the most attacking option. */
const attacker = (seed: string, trait: number) => {
  let s = createDraft({ seed, formation: "433", mode: "classic", engineVersion: "9" });
  while (!isDraftComplete(s)) {
    const x = describeOffer(s);
    let best = 0;
    currentOffer(s)!.options.forEach((_, i) => {
      if (x[i]![trait]! > x[best]![trait]!) best = i;
    });
    s = pickOption(s, best).state;
  }
  return encodeChallenge(buildChallengePayload(s, runSeason(s)));
};

describe("your double", () => {
  it("needs three runs, then learns the habit and says how often it is right", () => {
    const t0 = performance.now();
    const runs = Array.from({ length: 8 }, (_, i) => choicesOf(attacker(`doubles${i}`, 3))!) as Choice[][];
    expect(meetDouble(runs.slice(0, 2))).toBeNull();
    const d = meetDouble(runs)!;
    expect(d.games).toBe(8);
    expect(d.weights[3]!).toBeGreaterThan(1);
    expect(d.accuracy!).toBeGreaterThan(d.chance + 25);
    expect(performance.now() - t0).toBeLessThan(6000);
  });
  it("signs a run that verifies like any other challenge", () => {
    const token = doubleRun([0.9, 0.5, 0.8, 0, 0, 0], { seed: "doublerun1", formation: "433", mode: "classic" }, "Ton double");
    const v = decodeChallenge(token);
    expect(v.ok && v.challenge.creatorName).toBe("Ton double");
    expect(favourite([1, 0, 0, 0, 0, 0], [[-1, 0, 0, 0, 0, 0], [1, 0, 0, 0, 0, 0]])).toBe(1);
  });
});
