import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createDraft, draftRatings, isDraftComplete, pickOption } from "@/engine";
import { ENGINE_VERSION } from "@/engine/version";
import { ALL_CLUB_ERAS, currentEraId, currentPlayerEraId, erasForEngine, getPlayerEra, hasPlayerEra, playerEraIdsOf, rootEraId } from "@/data";
import { REVISIONS } from "@/data/revisions";
import { personIdOf } from "@/games/world";
import { digestLines } from "./replay";

describe("engine v9: revised ratings", () => {
  it("replays every published engine exactly as it was", () => {
    const saved = readFileSync("tests/fixtures/replay.txt", "utf8").trim().split("\n");
    expect(digestLines(["2", "3", "4", "5", "6", "7", "8", "9"])).toEqual(saved);
  }, 60_000);

  it("each engine sees one version of a side", () => {
    expect(ENGINE_VERSION).toBe("9");
    for (const v of ["3", "8", "9"]) {
      const roots = erasForEngine(v).map((e) => rootEraId(e.id));
      expect(new Set(roots).size, v).toBe(roots.length);
    }
    expect(erasForEngine("9")).toHaveLength(ALL_CLUB_ERAS.length);
    for (const id of Object.keys(REVISIONS)) expect(currentEraId(id)).not.toBe(id);
  });

  it("saved collections follow players into the revised squads", () => {
    for (const e of erasForEngine("8")) for (const id of e.playerEraIds) expect(hasPlayerEra(currentPlayerEraId(id)), id).toBe(true);
    expect(currentPlayerEraId("portugal-2004:fin-4")).toMatch(/:cristiano-ronaldo$/);
    expect(playerEraIdsOf("cristiano-ronaldo").some((id) => id.startsWith("portugal-2004"))).toBe(true);
    expect(playerEraIdsOf("fin-4")).toEqual([]);
  });

  it("one man, one level: no wide gap between two versions of the same years", () => {
    const by = new Map<string, { a: number; b: number; level: number; id: string }[]>();
    for (const e of ALL_CLUB_ERAS)
      for (const id of e.playerEraIds) {
        const k = personIdOf(id);
        by.set(k, [...(by.get(k) ?? []), { a: e.startYear, b: e.endYear, level: getPlayerEra(id).level, id }]);
      }
    const wide: string[] = [];
    for (const vs of by.values()) for (const x of vs) for (const y of vs) if (x.id < y.id && x.a <= y.b && y.a <= x.b && Math.abs(x.level - y.level) > 7) wide.push(`${x.id} ${x.level} / ${y.id} ${y.level}`);
    expect(wide).toEqual([]);
  });

  it("drafts complete with the new clubs in the pool", () => {
    const seen = new Set<string>();
    for (let i = 0; i < 200; i++) {
      let s = createDraft({ seed: `v40-${i}`, formation: "433", mode: "classic", engineVersion: "9" });
      for (const o of s.draw.rounds) seen.add(rootEraId(o.clubEraId));
      while (!isDraftComplete(s)) s = pickOption(s, 0).state;
      expect(draftRatings(s).overall).toBeGreaterThan(60);
    }
    expect(["basel-2009", "tigres-2015", "sundowns-2014", "foggia-1991", "stoke-2008"].some((id) => seen.has(id))).toBe(true);
  });
});
