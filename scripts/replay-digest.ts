/**
 * Fingerprints of finished drafts for every engine still replayable (tests/fixtures/replay.txt).
 * A line that changes means old links would show another side: raise the engine version instead of editing published rows.
 *   node scripts/run-ts.mjs scripts/replay-digest.ts 10 >> tests/fixtures/replay.txt   (a new engine adds its lines, once released)
 */
import { digestLines } from "../tests/replay";
console.log(digestLines(process.argv[3]?.split(",") ?? ["2", "3", "4", "5", "6", "7", "8", "9"]).join("\n"));
