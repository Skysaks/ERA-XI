"use client";

/** The Arena screens are written once; this file gives them ERA XI's voice, type and grass. */
import { useMemo } from "react";
import { getFormation } from "@/engine";
import type { FormationId, PlayerEra, Position } from "@/types";
import { eraSide, playMatch, sideFrom, type Side } from "@/games/match";
import { loadProfile } from "@/game/storage";
import { useExtra } from "@/components/extra/kit";
import { rngFor } from "@/engine";
import { arenaText, ordinal, type ArenaKey } from "../i18n";
import type { ArenaStore } from "../store";
import type { LiveSetup } from "../live";
import { setupOf } from "../live";

export { Shell, PersonSearch, SideSearch, ShareButton, dayLabel } from "@/components/extra/kit";
export { Button } from "@/components/ui";
export { speak, hush, voiceAvailable } from "@/shell/voice";

export type AT = (key: ArenaKey, params?: Record<string, string | number>) => string;
export function useArena() {
  const { side, team, country, t, lang } = useExtra();
  return useMemo(() => {
    const a: AT = (key, params) => arenaText(lang, key, params);
    return { a, lang, side, team, country, pos: (p: string) => t(`pos.${p}`), line: (l: string) => a(`line.${l}` as ArenaKey), nth: (n: number) => ordinal(lang, n) };
  }, [side, team, country, t, lang]);
}

/** ERA XI's surfaces: round corners, volt for what is yours, grass for what is played. */
export const css = {
  h2: "font-display text-[22px] font-bold",
  display: "font-display font-bold",
  huge: "font-display font-extrabold uppercase leading-[0.95]",
  num: "font-display font-extrabold tnum leading-none",
  card: "rounded-[14px] border border-line bg-ink-2",
  hero: "rounded-[14px] bg-pitch",
  cell: "rounded-[10px] border border-line bg-ink-2",
  on: "border-volt bg-volt/15 text-volt",
  off: "border-line bg-ink-2 text-ash-2 hover:border-chalk/30",
  good: "bg-volt text-ink",
  bad: "bg-loss text-ink",
  mine: "text-volt",
  lose: "text-loss",
  bar: "bg-volt",
  barOther: "bg-chalk/40",
  input: "h-[52px] w-full min-w-0 rounded-[12px] border border-chalk/20 bg-ink-2 px-4 text-[16px] text-chalk placeholder:text-ash focus:border-volt focus:outline-none",
  chip: "min-h-11 rounded-full border px-4 text-[14.5px] font-semibold",
  link: "min-h-11 text-[14px] font-semibold text-volt",
  quiet: "min-h-11 text-[14px] text-ash-2 hover:text-chalk",
  row: "flex min-h-[52px] w-full min-w-0 items-center gap-3 rounded-[12px] border border-line bg-ink-2 px-3 py-1.5 text-left",
  gridHead: "text-[15px] min-[420px]:text-[18px]",
  range: "accent-volt",
  action: "h-[58px]! w-full text-[23px]!",
} as const;
export const MINE = "#d9ff43";
export const INK = "#080a09";
export const DISPLAY_FONT = "Barlow Condensed, Arial Narrow, sans-serif";

export interface Mine {
  formation: FormationId;
  lineup: PlayerEra[];
}
export interface ArenaProps {
  onBack: () => void;
  store: ArenaStore;
  update: (fn: (s: ArenaStore) => ArenaStore) => void;
  today: string;
  mine: Mine | null;
  runs: readonly string[];
  onPerson: (id: string) => void;
  onLive: (a: string, b: string) => void;
  onRound: (leagueId: string, round: number) => void;
  leagueUrl: (code: string) => string;
}

export const ME = "me";
const sideById = (id: string, mine: Mine | null): Side => (id === ME && mine ? sideFrom(ME, mine.lineup, mine.formation) : eraSide(id));
export const liveSetup = (id: string, mine: Mine | null, name: string): LiveSetup => setupOf(sideById(id, mine), name);
export const scoreOnly = (a: Side, b: Side, seed: string): [number, number] => playMatch(a, b, rngFor(seed, "auction"), false).score;
export const levelOf = (s: Side): number => s.ratings.overall;

export const soundOn = (): boolean => {
  try {
    return loadProfile().settings.sound;
  } catch {
    return false;
  }
};
export const lessMotion = (): boolean => {
  const asked = document.documentElement.dataset.motion;
  return asked === "reduced" || (asked !== "full" && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
};

/** What a dot on the pitch says. */
export const dotText = (n: string, pos: (p: string) => string): string => pos(n);

/** Chalk lines of a football pitch in a 68 × 105 box. */
export function FieldLines({ stroke }: { stroke: string }) {
  return (
    <g fill="none" stroke={stroke} strokeWidth={0.35}>
      <rect x={0.4} y={0.4} width={67.2} height={104.2} />
      <path d="M0.4 52.5h67.2" />
      <circle cx={34} cy={52.5} r={9.15} />
      <path d="M13.84 0.4v16.1h40.32V0.4M24.84 0.4v5.1h18.32V0.4M13.84 104.6V88.5h40.32v16.1M24.84 104.6v-5.1h18.32v5.1M26.7 16.5a9.15 9.15 0 0 0 14.6 0M26.7 88.5a9.15 9.15 0 0 1 14.6 0" />
      <path d="M30.34 0.4v-1.6h7.32v1.6M30.34 104.6v1.6h7.32v-1.6" strokeWidth={0.6} />
    </g>
  );
}
export const FIELD = { w: 68, h: 105, grass: "#123328", stripe: "#14392d", dot: 2.15, font: 2.1 };
/** Shirt text on a dot: the position, short. */
export const slotName = (formation: FormationId, i: number): Position => getFormation(formation).slots[i]!.position;
