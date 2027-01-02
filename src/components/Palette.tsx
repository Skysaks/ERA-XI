"use client";

import { useDeferredValue, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { ModeId } from "@/types";
import { getClub, getClubEra } from "@/data";
import { MODE_IDS } from "@/engine";
import type { Settings } from "@/game/settings";
import { useI18n } from "@/i18n/react";
import { LANGS, LANG_NAME } from "@/i18n";
import { fold, searchPersons, warmPersons } from "@/games/world";
import { inSlices } from "@/shell/slices";
import { useDialog } from "@/shell/a11y";
import { voiceAvailable } from "@/shell/voice";
import { ARENA_GAMES } from "@/arena/games";
import { arenaText } from "@/arena/i18n";
import { SearchIcon } from "./SearchIcon";
import { useExtra, useSideSearch, type ExtraScreen } from "./extra/kit";

export interface PaletteProps {
  /** What was typed before the field was there. */
  typed?: () => string;
  onClose: () => void;
  settings: Settings;
  onSettings: (patch: Partial<Settings>) => void;
  onMode: (m: ModeId) => void;
  onExtra: (s: ExtraScreen) => void;
}
interface Item {
  id: string;
  name: string;
  kind: string;
  note?: string;
  /** Other words that find it. */
  also?: string;
  run: () => void;
  /** Stay open: settings are switched in place. */
  stay?: boolean;
}

/** One field for everything: players, sides, modes, games and settings. Ctrl/⌘ K or "/" from any screen without a draft. */
export function Palette({ typed, onClose, settings, onSettings, onMode, onExtra }: PaletteProps) {
  const { g, t, side } = useExtra();
  const { lang, setLang } = useI18n();
  const [q, setQ] = useState("");
  useLayoutEffect(() => {
    const before = typed?.();
    if (before) setQ(before);
    // Once, when the field is there.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const query = useDeferredValue(q);
  const [at, setAt] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const id = useId();
  useDialog(box, true, onClose);
  const sides = useSideSearch();
  useEffect(() => inSlices(warmPersons(), () => {}), []);

  const fixed = useMemo<Item[]>(() => {
    const onOff = (v: boolean) => g(v ? "find.on" : "find.off");
    const games = (["dynasty", "double", "cup", "clash", "thread", "mystery", "almanac"] as const).map((x) => ({ id: `x-${x}`, name: g(`${x}.name`), kind: g("find.game"), run: () => onExtra({ id: x }) }));
    const arena: Item[] = ARENA_GAMES.map((x) => ({ id: `x-${x}`, name: arenaText(lang, `${x}.name`), kind: g("find.game"), run: () => onExtra({ id: x }) }));
    const first: ModeId[] = ["classic", "daily", "weekly"];
    const modes = [...first, ...MODE_IDS.filter((m) => !first.includes(m))].map((m) => ({ id: `m-${m}`, name: t(`mode.${m}.name`), kind: g("find.mode"), run: () => onMode(m) }));
    const toggles: Item[] = [
      { id: "s-contrast", name: g("find.contrast"), kind: g("find.setting"), note: onOff(settings.highContrast), stay: true, run: () => onSettings({ highContrast: !settings.highContrast }) },
      { id: "s-text", name: g("find.largeText"), kind: g("find.setting"), note: onOff(settings.largeText), stay: true, run: () => onSettings({ largeText: !settings.largeText }) },
      ...(voiceAvailable() ? [{ id: "s-voice", name: g("find.voice"), kind: g("find.setting"), note: onOff(settings.voice), stay: true, run: () => onSettings({ voice: !settings.voice }) }] : []),
      ...LANGS.filter((l) => l !== lang).map((l) => ({ id: `l-${l}`, name: LANG_NAME[l], kind: g("find.setting"), also: "langue language idioma", stay: true, run: () => setLang(l) })),
    ];
    return [...modes.slice(0, 3), ...arena, ...games, ...modes.slice(3), ...toggles];
  }, [g, t, lang, setLang, settings.highContrast, settings.largeText, settings.voice, onExtra, onMode, onSettings]);

  const items = useMemo<Item[]>(() => {
    const f = fold(query).trim();
    if (!f) return fixed.slice(0, 12);
    const hit = fixed.filter((x) => fold(`${x.name} ${x.also ?? ""}`).split(/\s+/).some((w) => w.startsWith(f)) || fold(x.name).includes(f)).slice(0, 5);
    if (f.length < 2) return hit;
    const people = searchPersons(f, 7).map((p) => ({ id: `p-${p.id}`, name: p.name, kind: g("find.player"), note: `${t(`pos.${p.position}`)} · ${p.peak}`, run: () => onExtra({ id: "almanac", person: p.id }) }));
    const teams = sides(f, 6).map((e) => ({ id: `t-${e}`, name: side(e), kind: g("find.side"), run: () => onExtra({ id: "almanac", era: e }) }));
    const exact = teams.some((x) => fold(x.name).startsWith(f));
    // A sentence rather than a name: hand it to the Scout.
    const scout: Item[] = f.split(/\s+/).length > 2 ? [{ id: "x-ask", name: `${arenaText(lang, "scout.name")}: ${query.trim()}`, kind: g("find.game"), run: () => onExtra({ id: "scout", q: query }) }] : [];
    const names = [...hit, ...(exact ? [...teams, ...people] : [...people, ...teams])];
    return names.length > 2 ? [...names, ...scout] : [...scout, ...names];
  }, [query, fixed, g, t, lang, sides, side, onExtra]);

  const cursor = Math.min(at, Math.max(0, items.length - 1));
  useEffect(() => {
    list.current?.children[cursor]?.scrollIntoView({ block: "nearest" });
  }, [cursor, items]);
  const run = (x: Item | undefined) => {
    if (!x) return;
    if (!x.stay) onClose();
    x.run();
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-center px-3 pt-[max(12px,env(safe-area-inset-top))] sm:pt-[12vh]" role="dialog" aria-modal="true" aria-label={g("find.title")}>
      <button type="button" tabIndex={-1} aria-hidden className="absolute inset-0 bg-ink/80 animate-fade" onClick={onClose} />
      <div ref={box} tabIndex={-1} className="relative flex max-h-[min(620px,80dvh)] w-full max-w-[560px] flex-col self-start overflow-hidden rounded-[18px] border border-chalk/20 bg-ink-2 outline-none animate-rise">
        <div className="flex items-center gap-2 border-b border-line px-4 focus-within:border-volt/60">
          <SearchIcon />
          <input
            data-autofocus
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setAt(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                e.preventDefault();
                if (items.length) setAt((cursor + (e.key === "ArrowDown" ? 1 : items.length - 1)) % items.length);
              } else if (e.key === "Enter") {
                e.preventDefault();
                run(items[cursor]);
              }
            }}
            role="combobox"
            aria-expanded={items.length > 0}
            aria-controls={`${id}-list`}
            aria-activedescendant={items.length ? `${id}-${cursor}` : undefined}
            aria-autocomplete="list"
            aria-label={g("find.label")}
            placeholder={g("find.label")}
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="go"
            className="h-14 min-w-0 flex-1 bg-transparent text-[17px] text-chalk !outline-none placeholder:text-ash"
          />
          <button type="button" onClick={onClose} aria-label={t("common.close")} className="-mr-2 grid size-11 shrink-0 place-items-center rounded-full text-ash-2 hover:text-chalk">
            <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden>
              <path d="M4 4l10 10M14 4L4 14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </button>
        </div>
        <ul ref={list} id={`${id}-list`} role="listbox" aria-label={g("find.title")} className="min-h-0 flex-1 overflow-y-auto overscroll-contain py-1.5">
          {items.map((x, i) => (
            <li
              key={x.id}
              id={`${id}-${i}`}
              role="option"
              aria-selected={i === cursor}
              data-find={x.id}
              onPointerMove={() => i !== cursor && setAt(i)}
              onClick={() => run(x)}
              className={`mx-1.5 flex min-h-12 cursor-pointer items-center gap-3 rounded-[10px] px-3 ${i === cursor ? "bg-chalk/[0.09]" : ""}`}
            >
              {x.id.startsWith("t-") && <span className="h-6 w-[3px] shrink-0 rounded-full" style={{ background: getClub(getClubEra(x.id.slice(2)).clubId).color }} aria-hidden />}
              <span className="min-w-0 flex-1 truncate font-display text-[19px] font-bold leading-tight">{x.name}</span>
              {x.note && <span className="shrink-0 text-[13px] text-chalk tnum">{x.note}</span>}
              <span className="shrink-0 text-[12px] text-ash">{x.kind}</span>
            </li>
          ))}
        </ul>
        {items.length === 0 && <p className="px-4 pb-4 text-[14px] text-ash-2">{g("search.none")}</p>}
        <p className="hidden border-t border-line px-4 py-2 text-[12px] text-ash sm:block">{g("find.keys")}</p>
        <p className="sr-only" role="status">{q ? g("find.count", { n: items.length }) : ""}</p>
      </div>
    </div>
  );
}
