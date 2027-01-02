/**
 * THE SCOUT: asks the dataset in plain words ("Brazilian centre-back from the 90s rated over 88"), in three
 * languages at once, offline. It shows what it understood, and says so when a word meant nothing to it.
 */
import { allFacts, allSides, factOf, sideNames, versionAttr } from "./facts";
import { NATIONS, POSITIONS, QUALITIES, type Quality } from "./words";
import { searchPersons } from "./facts";
import type { Fact, Version } from "./types";

export type Chip =
  | { k: "pos"; v: string[] }
  | { k: "nat"; v: string }
  | { k: "decade"; v: number }
  | { k: "year"; v: number }
  | { k: "min" | "max"; v: number }
  | { k: "team"; v: string }
  | { k: "mate"; v: string }
  | { k: "quality"; v: Quality };
export interface Understood {
  chips: (Chip & { not?: boolean })[];
  /** Words that led nowhere. */
  lost: string[];
}
export interface Found {
  person: Fact;
  version: Version;
  /** Value of the quality asked for, if any. */
  value: number | null;
}

const bare = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ø/gi, "o")
    .replace(/ł/gi, "l")
    .replace(/ß/g, "ss")
    .replace(/æ/gi, "ae")
    .replace(/[’']/g, " ")
    .toLowerCase();

const FILLER = new Set(
  (
    "a an the of de du des d l la le les un une et and y o ou or en in au aux el los las del al with avec con who qui que quien quienes played play playing joue jouait jouaient joueur joueurs player players jugador jugadores jugaron jugo jugado note notes notee rated rating rate nota valorado valorados plus mas more than than dans from des for pour por para is are was were est sont ete ont been has have had a un some some all tous todos show me montre moi muestrame find trouve cherche busca quel quels which what years year annee annees ans anos ano decade decada equipe team equipo club side seleccion selection national nationale best meilleur meilleurs mejor mejores top tres very muy bon bons bonne good great buen buenos grand grands fort forts strong fuerte fuertes temps epoque era epoca shirt maillot camiseta ayant give donne dame je veux want quiero un must doit avoir passe passes par mais but pero pasado paso came come gone went his son sa ses their leur leurs su sus ai they ils elle il he they"
  ).split(/\s+/),
);
const NEG = new Set(["sans", "jamais", "pas", "not", "never", "without", "sin", "nunca", "no", "except", "sauf", "salvo", "excepto"]);
const MATE = /\b(?:coequipiers? d(?:e|u)?|partenaires? d(?:e|u)?|a joue avec|ont joue avec|jouaient avec|joue avec|team[ -]?mates? of|played with|play with|alongside|companeros? de|jug(?:o|aron|ado) con|junto a|avec|with|con)\s+/;

interface TeamName {
  team: string;
  text: string;
  /** The full name, not one word of it. */
  whole: boolean;
}
let teamNames: TeamName[] | null = null;
function teams(): TeamName[] {
  if (teamNames) return teamNames;
  const all = new Map<string, TeamName>();
  const shared = new Map<string, Set<string>>();
  for (const s of allSides()) {
    // A country is a nationality here; only the British and Irish Lions are a team apart.
    if (s.nation && s.country !== "LIO") continue;
    for (const n of sideNames(s.team)) {
      const whole = bare(n).replace(/[^a-z0-9]+/g, " ").trim();
      for (const text of [whole, ...(s.nation ? [] : whole.split(" ")).filter((w) => w.length >= 4 && !GENERIC.has(w))]) {
        const k = `${s.team}|${text}`;
        const known = all.get(k);
        all.set(k, { team: s.team, text, whole: text === whole || Boolean(known?.whole) });
        shared.set(text, (shared.get(text) ?? new Set()).add(s.team));
      }
    }
  }
  // "Manchester" alone could be two clubs: one word of a name counts only when a single club has it.
  teamNames = [...all.values()].filter((x) => x.whole || shared.get(x.text)!.size === 1).sort((a, b) => b.text.length - a.text.length);
  return teamNames;
}
const GENERIC = new Set(["club", "real", "city", "united", "sporting", "athletic", "racing", "deportivo", "stade", "rugby", "town", "county", "saint", "inter", "west", "york", "park", "university", "union", "olympique", "francais", "irish", "london", "welsh", "scottish"]);

export function understand(input: string): Understood {
  let text = ` ${bare(input).replace(/[^a-z0-9+<>=\s.-]+/g, " ").replace(/\s+/g, " ")} `;
  const chips: Understood["chips"] = [];
  const take = (re: RegExp, fn: (m: RegExpExecArray) => void) => {
    for (let guard = 0; guard < 6; guard++) {
      const m = re.exec(text);
      if (!m) return;
      fn(m);
      text = `${text.slice(0, m.index)} ${text.slice(m.index + m[0].length)}`.replace(/\s+/g, " ").padEnd(1);
      if (!text.startsWith(" ")) text = ` ${text}`;
    }
  };
  const negBefore = (at: number) => {
    const before = text.slice(0, at).trim().split(" ").slice(-4);
    return before.some((w) => NEG.has(w));
  };

  // Numbers: periods first, so that "années 90" is never read as a rating.
  take(/\b(?:annees|ann ees|anos|decade|decada|decennie|the)\s+(?:des?\s+|d\s+)?(?:19|20)?(\d)0(?: ?s)?\b/, (m) => chips.push({ k: "decade", v: decadeOf(Number(m[1])) }));
  take(/\b(?:19|20)?(\d)0 ?s\b/, (m) => chips.push({ k: "decade", v: decadeOf(Number(m[1])) }));
  take(/\b((?:19|20)\d\d)\b/, (m) => chips.push({ k: "year", v: Number(m[1]) }));
  take(/\b(?:entre|between)\s+(\d\d)\s+(?:et|and|y|e)\s+(\d\d)\b/, (m) => chips.push({ k: "min", v: Number(m[1]) }, { k: "max", v: Number(m[2]) }));
  take(/(?:\b(?:moins de|under|below|less than|menos de|au plus|at most|como mucho|max(?:imum)?)|<=?)\s*(\d\d)\b/, (m) => chips.push({ k: "max", v: Number(m[1]) }));
  take(/(?:\b(?:plus de|au moins|over|above|more than|at least|mas de|al menos|minimum|min|a partir de)|>=?)\s*(\d\d)\b/, (m) => chips.push({ k: "min", v: Number(m[1]) }));
  take(/\b(\d\d)\s*(?:\+|et plus|and over|or more|o mas|y mas)/, (m) => chips.push({ k: "min", v: Number(m[1]) }));

  // Someone's team-mates: the longest run of words that is a known name, then "and" another.
  const mate = MATE.exec(text);
  if (mate) {
    const not = negBefore(mate.index + 1);
    let after = text.slice(mate.index + mate[0].length).trim().split(" ");
    for (let more = true; more; ) {
      more = false;
      for (let n = Math.min(4, after.length); n > 0; n--) {
        const q = after.slice(0, n).join(" ");
        if (n === 1 && (q.length < 4 || FILLER.has(q) || teams().some((t) => t.text === q))) break;
        const hit = searchPersons(q, 1)[0];
        if (!hit || !` ${bare(hit.name).replace(/[^a-z0-9]+/g, " ")} `.includes(` ${q.replace(/[^a-z0-9]+/g, " ")} `)) continue;
        chips.push({ k: "mate", v: hit.id, ...(not ? { not } : {}) });
        after = after.slice(n);
        const link = /^(?:et|and|y|e)(?: (?:de|du|d|avec|with|con|of))? /.exec(`${after.join(" ")} `);
        if (link) {
          after = after.join(" ").slice(link[0].length).split(" ");
          more = true;
        }
        text = `${text.slice(0, mate.index)} ${after.join(" ")} `;
        break;
      }
    }
  }
  for (const t of teams()) {
    const at = text.replace(/[^a-z0-9]/g, " ").indexOf(` ${t.text} `);
    if (at < 0) continue;
    const not = negBefore(at + 1);
    if (!chips.some((c) => c.k === "team" && c.v === t.team)) chips.push({ k: "team", v: t.team, ...(not ? { not } : {}) });
    text = `${text.slice(0, at)} ${text.slice(at + t.text.length + 1)}`;
  }
  for (const [pos, words] of POSITIONS)
    take(new RegExp(`\\b(?:${words})\\b`), () => chips.some((c) => c.k === "pos" && c.v.join() === pos.join()) || chips.push({ k: "pos", v: [...pos] }));
  for (const [nat, stems] of NATIONS)
    take(new RegExp(`\\b(?:${stems})[a-z]*\\b`), (m) => chips.push({ k: "nat", v: nat, ...(negBefore(m.index + 1) ? { not: true } : {}) }));
  for (const [q, words] of QUALITIES) take(new RegExp(`\\b(?:${words})[a-z]*\\b`), () => chips.some((c) => c.k === "quality" && c.v === q) || chips.push({ k: "quality", v: q }));

  const lost = [...new Set(text.split(/[\s.-]+/).filter((w) => w.length > 2 && !FILLER.has(w) && !NEG.has(w) && !/^\d+$/.test(w)))];
  return { chips, lost };
}
const decadeOf = (d: number) => (d >= 4 ? 1900 + d * 10 : 2000 + d * 10);

export function search(u: Understood, limit = 60): { found: Found[]; total: number } {
  const of = <K extends Chip["k"]>(k: K, not = false) => u.chips.filter((c) => c.k === k && Boolean(c.not) === not) as unknown as (K extends "min" | "max" ? { v: number } : Extract<Chip, { k: K }>)[];
  if (!u.chips.length) return { found: [], total: 0 };
  const sides = new Map(allSides().map((s) => [s.id, s]));
  const matesOf = (id: string) => new Set(factOf(id)!.versions.flatMap((v) => sides.get(v.side)!.squad.map((x) => x.person)));
  const mates = of("mate").map((c) => ({ id: c.v, set: matesOf(c.v) }));
  const never = of("mate", true).map((c) => matesOf(c.v));
  const pos = of("pos").flatMap((c) => c.v);
  const nats = of("nat").map((c) => c.v);
  const notNats = of("nat", true).map((c) => c.v);
  const teamsAsked = of("team").map((c) => c.v);
  const notTeams = of("team", true).map((c) => c.v);
  const periods: [number, number][] = [...of("decade").map((c): [number, number] => [c.v, c.v + 9]), ...of("year").map((c): [number, number] => [c.v, c.v])];
  const min = Math.max(0, ...of("min").map((c) => c.v));
  const max = Math.min(100, ...of("max").map((c) => c.v));
  const quality = of("quality")[0]?.v ?? null;
  const out: Found[] = [];
  for (const p of allFacts()) {
    if (nats.length && !(p.nat && nats.includes(p.nat))) continue;
    if (p.nat && notNats.includes(p.nat)) continue;
    if (notTeams.some((t) => p.teams.has(t))) continue;
    if (!teamsAsked.every((t) => p.teams.has(t))) continue;
    if (!mates.every((m) => m.set.has(p.id) && m.id !== p.id) || never.some((s) => s.has(p.id))) continue;
    let best: Version | null = null;
    for (const v of p.versions) {
      const s = sides.get(v.side)!;
      // One team asked: that shirt. Several: the best of the ones he wore.
      if (teamsAsked.length && !teamsAsked.includes(s.team)) continue;
      if (periods.length && !periods.some(([a, b]) => s.from <= b && s.to >= a)) continue;
      if (pos.length && !v.pos.some((x) => pos.includes(x))) continue;
      if (v.rating < min || v.rating > max) continue;
      if (!best || (quality ? versionAttr(v.key, quality) > versionAttr(best.key, quality) : v.rating > best.rating)) best = v;
    }
    if (best) out.push({ person: p, version: best, value: quality ? Math.round(versionAttr(best.key, quality)) : null });
  }
  out.sort((a, b) => (quality ? b.value! - a.value! : 0) || b.version.rating - a.version.rating || a.person.name.localeCompare(b.person.name));
  return { found: out.slice(0, limit), total: out.length };
}
