/** TEAM SHEET: one great side, as many of its players as you can name before the whistle. */
import { allSides, rng } from "./facts";
import type { SideFact, Version } from "./types";

export const SHEET_SECONDS = 180;

export function sheetSide(seed: string): SideFact {
  const good = allSides().filter((s) => s.squad.length >= 12);
  const top = [...good].sort((a, b) => b.strength - a.strength || a.id.localeCompare(b.id)).slice(0, Math.ceil(good.length / 3));
  return rng(`${seed}:sheet`).pick(top);
}

const bare = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ø/gi, "o")
    .replace(/ł/gi, "l")
    .replace(/đ/gi, "d")
    .replace(/ß/g, "ss")
    .replace(/æ/gi, "ae")
    .replace(/ı/g, "i")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/** Every way of writing a name that counts: whole, the usual short form, or any ending ("van Basten", "Basten"). */
export function spellings(v: Pick<Version, "name" | "short">): Set<string> {
  const out = new Set<string>();
  for (const n of [v.name, v.short]) {
    const words = bare(n).split(" ").filter(Boolean);
    for (let i = 0; i < words.length; i++) {
      const tail = words.slice(i).join(" ");
      if (tail.replace(/ /g, "").length >= 3) out.add(tail);
    }
  }
  return out;
}

/** Players of the squad this text names and who are still missing. Brothers who share a name come together. */
export function named(text: string, squad: readonly Version[], found: ReadonlySet<string>): Version[] {
  const q = bare(text);
  if (q.length < 3) return [];
  return squad.filter((v) => !found.has(v.key) && spellings(v).has(q));
}

export const initials = (name: string) => name.split(/[\s-]+/).filter(Boolean).map((w) => `${w[0]!.toUpperCase()}.`).join(" ");
