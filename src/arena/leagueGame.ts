/** How a league round becomes an ERA XI draft, and a finished draft a short line in the league's link. */
import type { DraftConfig, FormationId } from "@/types";
import { ALL_FORMATION_IDS, ENGINE_VERSION, decodeChallenge, encodeChallenge, parseChallengeToken, type ChallengePayload } from "@/engine";
import { rng } from "./facts";

export const leagueSeed = (id: string, round: number): string => `lg${id}${round}`;
/** The offers depend on the formation, so the round sets it too. It can still be changed once the eleven are in. */
const leagueFormation = (id: string, round: number): FormationId => rng(leagueSeed(id, round)).pick(ALL_FORMATION_IDS);
/** No reroll, same draws for everyone: only the choices differ. */
export const leagueConfig = (id: string, round: number): DraftConfig => ({ seed: leagueSeed(id, round), formation: leagueFormation(id, round), mode: "noreroll", engineVersion: ENGINE_VERSION });

export function packRun(token: string): string | null {
  const p = parseChallengeToken(token);
  return p ? [p.e, p.f, p.g ?? "", p.p, p.l, p.sc].join(".") : null;
}
export function unpackRun(packed: string, id: string, round: number): string | null {
  const [e, f, g, p, l, sc] = packed.split(".");
  if (!e || !f || !p || !l || !sc) return null;
  try {
    return encodeChallenge({ v: 1, e, s: leagueSeed(id, round), m: "noreroll", f, sc: Number(sc), p, r: -1, l, ...(g ? { g } : {}) } as ChallengePayload);
  } catch {
    return null;
  }
}
export function verifyRun(token: string, id: string, round: number): { points: number } | null {
  const p = parseChallengeToken(token);
  if (!p || p.s !== leagueSeed(id, round) || p.m !== "noreroll" || p.f !== leagueFormation(id, round)) return null;
  const d = decodeChallenge(token);
  return d.ok ? { points: d.challenge.creatorResult.points } : null;
}
/** The round a finished draft belongs to, read from its seed. */
export const isLeagueRun = (token: string): boolean => /^lg[a-z2-9]{8}\d$/.test(parseChallengeToken(token)?.s ?? "");
