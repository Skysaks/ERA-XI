"use client";

import { lazy, useState, type ComponentType } from "react";
import type { Lang } from "@/i18n";
import { loadKnowledge } from "@/knowledge/catalog";
import { loadNationality } from "@/data";
import { loadEraContext } from "@/knowledge/eraContext";
import { loadHelp } from "@/help/catalog";

/**
 * Secondary surfaces, split out of the first-load bundle. Each loader is also called once the
 * app is idle (prefetchSecondary), so the chunks are in the HTTP / service-worker cache before
 * anyone taps — solo play never needs the network after the first load.
 */
const loaders = {
  analysis: () => import("./AnalysisSheet"),
  duel: () => import("./DuelApp").then((m) => ({ default: m.DuelApp })),
  settings: () => import("./SettingsSheet").then((m) => ({ default: m.SettingsSheet })),
  // The Passport counts nationalities: it resolves only once that table (its own chunk) is in.
  passport: () => Promise.all([import("./PassportSheet"), loadNationality(), loadEraContext()]).then(([m]) => ({ default: m.PassportView })),
  gallery: () => import("./GalleryView").then((m) => ({ default: m.GalleryView })),
  school: () => import("./KnowledgeViews").then((m) => ({ default: m.RoleSchoolView })),
  help: () => import("./HelpCenter"),
  extra: () => Promise.all([import("./extra/ExtraTime"), loadNationality(), loadEraContext()]).then(([m]) => ({ default: m.ExtraTime })),
  find: () => import("./Palette").then((m) => ({ default: m.Palette })),
  par: () => import("./extra/ParOfDraw").then((m) => ({ default: m.ParOfDraw })),
  myera: () => import("./MyEra").then((m) => ({ default: m.MyEraView })),
};

/**
 * A lazy screen that is already here opens at once. React holds back the reveal of anything that suspended by up to
 * 300 ms, even when the code arrived long ago; a surface fetched ahead therefore skips Suspense altogether.
 */
type Loader<P> = () => Promise<{ default: ComponentType<P> }>;
const warmers: (() => Promise<unknown>)[] = [];
function split<P extends object>(load: Loader<P>): ComponentType<P> {
  let here: ComponentType<P> | null = null;
  const fetch = () =>
    load().then((m) => {
      here = m.default;
      return m;
    });
  warmers.push(fetch);
  const Later = lazy(fetch) as unknown as ComponentType<P>;
  return function Split(props: P) {
    // Chosen once per opening: a surface never swaps identity (and loses its state) under the player.
    const [Screen] = useState<ComponentType<P>>(() => here ?? Later);
    return <Screen {...props} />;
  };
}

export const LazyAnalysisSheet = split(loaders.analysis);
export const LazyDuelApp = split(loaders.duel);
export const LazySettingsSheet = split(loaders.settings);
export const LazyPassportView = split(loaders.passport);
export const LazyGalleryView = split(loaders.gallery);
export const LazyRoleSchoolView = split(loaders.school);
export const LazyHelpCenter = split(loaders.help);
export const LazyExtraTime = split(loaders.extra);
export const LazyPalette = split(loaders.find);
export const LazyParOfDraw = split(loaders.par);
export const LazyMyEraView = split(loaders.myera);

let prefetched = false;
/** Also warms the Knowledge Layer catalog of the current language (its own chunk). */
export function prefetchSecondary(lang?: Lang): void {
  if (prefetched || typeof window === "undefined") return;
  prefetched = true;
  const run = () => {
    for (const warm of warmers) void warm().catch(() => (prefetched = false));
    if (lang) void loadKnowledge(lang).catch(() => {});
    // Nationalities feed end-of-run discoveries and the Passport, never the draft itself.
    void loadNationality().catch(() => {});
    // Era context (coaches, honours) for the Passport and profiles; Help text for the language.
    void loadEraContext().catch(() => {});
    if (lang) void loadHelp(lang).catch(() => {});
  };
  const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
  if (w.requestIdleCallback) w.requestIdleCallback(run, { timeout: 4000 });
  else setTimeout(run, 1500);
}
