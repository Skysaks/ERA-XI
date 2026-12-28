import { createDraft, draftRatings, isDraftComplete, pickOption } from "@/engine";
import { runSeason } from "@/engine/season";
import type { DraftConfig } from "@/types";

const MODES = ["classic", "iq", "noreroll", "nations", "cult", "champions"] as const;

/** One line per engine × mode × seed: picks taken on a fixed rule, then the season they produce. */
export function digestLines(engines: readonly string[]): string[] {
  const out: string[] = [];
  for (const engineVersion of engines)
    for (const mode of MODES)
      for (const seed of ["replay01", "replay02", "replay03"]) {
        const formation = seed === "replay02" ? "4231" : "433";
        try {
          let s = createDraft({ seed, mode, formation, engineVersion } as DraftConfig);
          for (let i = 0; !isDraftComplete(s); i++) s = pickOption(s, (i * 2 + seed.length) % s.draw.rounds[s.round]!.options.length).state;
          const season = runSeason(s);
          out.push(`${engineVersion} ${mode} ${seed} ${draftRatings(s).overall} ${season.points} ${s.picks.map((p) => p.playerEraId).join(",")}`);
        } catch (e) {
          out.push(`${engineVersion} ${mode} ${seed} ! ${(e as Error).message.slice(0, 60)}`);
        }
      }
  return out;
}
