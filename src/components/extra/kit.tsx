"use client";

import { useId, useMemo, useRef, useState, type ReactNode } from "react";
import type { Lang } from "@/i18n";
import { useI18n } from "@/i18n/react";
import { getClub, getClubEra } from "@/data";
import { nationName } from "@/knowledge/nations";
import { gameText, type GameKey } from "@/games/i18n";
import { fold, getPerson, rankBy, searchPersons, type Person } from "@/games/world";
import { ALL_CLUB_ERAS } from "@/data";
import type { ArenaScreen } from "@/arena/games";

export type ExtraScreen =
  | { id: "hub" }
  | { id: "thread" }
  | { id: "mystery" }
  | { id: "dynasty" }
  | { id: "cup" }
  | { id: "double" }
  | { id: "clash"; a?: string; b?: string }
  | { id: "almanac"; person?: string; era?: string }
  | ArenaScreen;

/** "pays de Galles" opens a line here: capital first. */
const sentence = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export type GT = (key: GameKey, params?: Record<string, string | number>) => string;

/** Texts, and team names as the reader says them ("Allemagne 2014", "Barcelona 2008–2012"). */
export function useExtra() {
  const { lang, t, ...rest } = useI18n();
  return useMemo(() => {
    const g: GT = (key, params) => gameText(lang as Lang, key, params);
    const team = (clubId: string) => {
      const c = getClub(clubId);
      // "West Germany" shares today's code with Germany: it keeps its own name.
      return c.kind === "nation" && c.id !== "west-germany" ? sentence(nationName(c.country, lang, t)) : c.id === "west-germany" ? { en: "West Germany", fr: "RFA", es: "RFA" }[lang] : c.name;
    };
    const side = (eraId: string) => {
      const e = getClubEra(eraId);
      // Word joiners: a span of years never breaks at its dash.
      return `${team(e.clubId)} ${e.label.replace("–", "\u2060–\u2060")}`;
    };
    const country = (code: string) => sentence(nationName(code, lang, t));
    return { g, t, lang, team, side, country };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang, t, rest.setLang]);
}

export function Shell({ title, onBack, right, wide = false, children }: { title: string; onBack: () => void; right?: ReactNode; wide?: boolean; children: ReactNode }) {
  const { g } = useExtra();
  return (
    <main className={`mx-auto flex min-h-dvh w-full flex-col px-4 pb-[max(20px,env(safe-area-inset-bottom))] pt-[max(8px,env(safe-area-inset-top))] ${wide ? "max-w-[1080px]" : "max-w-[620px]"}`}>
      <header className="mb-3 flex min-h-12 items-center gap-1">
        <button type="button" onClick={onBack} aria-label={g("back")} className="-ml-3 grid size-11 shrink-0 place-items-center rounded-full text-ash-2 hover:bg-chalk/[0.06] hover:text-chalk">
          <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden>
            <path d="M12.5 4 6.5 10l6 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        <h1 className="min-w-0 flex-1 truncate font-display text-[24px] font-extrabold uppercase leading-none tracking-[0.03em]">{title}</h1>
        {right}
      </header>
      {children}
    </main>
  );
}

/** A team era: its colour as a thin stripe, its name, and whatever sits on the right. */
export function SideRow({ eraId, onClick, right, sub, disabled = false, big = false }: { eraId: string; onClick?: () => void; right?: ReactNode; sub?: ReactNode; disabled?: boolean; big?: boolean }) {
  const { team } = useExtra();
  const e = getClubEra(eraId);
  const body = (
    <>
      <span className="h-8 w-[3px] shrink-0 rounded-full" style={{ background: getClub(e.clubId).color }} aria-hidden />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className={`truncate font-display font-bold leading-tight tracking-[0.01em] ${big ? "text-[23px]" : "text-[19px]"}`}>
          {team(e.clubId)} <span className="font-semibold text-ash-2 tnum">{e.label}</span>
        </span>
        {sub && <span className="truncate text-[12px] text-ash">{sub}</span>}
      </span>
      {right}
    </>
  );
  const cls = "flex min-h-[52px] w-full min-w-0 items-center gap-3 rounded-[12px] border border-line bg-ink-2 px-3 py-1.5 text-left";
  return onClick ? (
    <button type="button" onClick={onClick} disabled={disabled} className={`${cls} hover:border-chalk/30 disabled:opacity-40`}>
      {body}
    </button>
  ) : (
    <div className={cls}>{body}</div>
  );
}

export function PersonRow({ person, onClick, sub, right }: { person: Person; onClick?: () => void; sub?: ReactNode; right?: ReactNode }) {
  const { t } = useExtra();
  const body = (
    <>
      <span className="w-9 shrink-0 text-center font-display text-[13px] font-bold uppercase tracking-[0.04em] text-ash">{t(`pos.${person.position}`)}</span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate font-display text-[19px] font-bold leading-tight">{person.name}</span>
        {sub && <span className="truncate text-[12px] text-ash">{sub}</span>}
      </span>
      {right ?? <span className="font-display text-[20px] font-bold text-chalk/80 tnum">{person.peak}</span>}
    </>
  );
  const cls = "flex min-h-[48px] w-full min-w-0 items-center gap-2 rounded-[12px] border border-line bg-ink-2 py-1.5 pl-1.5 pr-3 text-left";
  return onClick ? (
    <button type="button" onClick={onClick} className={`${cls} hover:border-chalk/30`}>
      {body}
    </button>
  ) : (
    <div className={cls}>{body}</div>
  );
}

/** Teams by name in the reader's language or the dataset's, newest great sides first. */
export function useSideSearch() {
  const { side } = useExtra();
  return useMemo(() => {
    const items = ALL_CLUB_ERAS.map((e) => ({ id: e.id, text: `${side(e.id)} ${getClub(e.clubId).name}` }));
    return (q: string, limit = 8, filter?: (id: string) => boolean) =>
      rankBy(filter ? items.filter((x) => filter(x.id)) : items, q, (x) => x.text, (x) => getClubEra(x.id).europeanCups.length * 100 + getClubEra(x.id).startYear, limit).map((x) => x.id);
  }, [side]);
}

/** Search field with keyboard selection. `find` returns the rows for a query. */
export function SearchBox<T>({ label, find, keyOf, textOf, metaOf, onPick, autoFocus = false }: { label: string; find: (q: string) => T[]; keyOf: (x: T) => string; textOf: (x: T) => string; metaOf?: (x: T) => ReactNode; onPick: (x: T) => void; autoFocus?: boolean }) {
  const { g } = useExtra();
  const [q, setQ] = useState("");
  const [at, setAt] = useState(0);
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const rows = useMemo(() => (fold(q).trim().length >= 2 ? find(q) : []), [q, find]);
  const pick = (x: T) => {
    setQ("");
    setAt(0);
    onPick(x);
    input.current?.focus({ preventScroll: true });
  };
  return (
    <div className="flex flex-col gap-1.5">
      <input
        ref={input}
        type="text"
        value={q}
        autoFocus={autoFocus}
        onChange={(e) => (setQ(e.target.value), setAt(0))}
        onKeyDown={(e) => {
          if (e.key === "Escape") return setQ("");
          const move = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
          const hit = e.key === "Enter" ? rows[at] : undefined;
          if (!move && !hit) return;
          e.preventDefault();
          if (hit) pick(hit);
          else setAt((n) => Math.max(0, Math.min(rows.length - 1, n + move)));
        }}
        role="combobox"
        aria-expanded={rows.length > 0}
        aria-controls={id}
        aria-autocomplete="list"
        aria-activedescendant={rows[at] ? `${id}-${at}` : undefined}
        aria-label={label}
        placeholder={label}
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="search"
        className="h-[52px] w-full rounded-[12px] border border-chalk/20 bg-ink-2 px-4 text-[16px] text-chalk placeholder:text-ash focus:border-volt focus:outline-none"
      />
      {fold(q).trim().length >= 2 && (
        <ul id={id} role="listbox" aria-label={label} className="flex flex-col overflow-hidden rounded-[12px] border border-line bg-ink-2">
          {rows.map((x, i) => (
            <li key={keyOf(x)} id={`${id}-${i}`} role="option" aria-selected={i === at} onClick={() => pick(x)} className={`flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 px-4 text-left text-[15px] ${i === at ? "bg-chalk/[0.08]" : "hover:bg-chalk/[0.05]"}`}>
              <span className="min-w-0 truncate">{textOf(x)}</span>
              {metaOf && <span className="shrink-0 text-[12px] text-ash tnum">{metaOf(x)}</span>}
            </li>
          ))}
          {rows.length === 0 && <li className="px-4 py-3 text-[13px] text-ash">{g("search.none")}</li>}
        </ul>
      )}
    </div>
  );
}

export function PersonSearch({ onPick, exclude, autoFocus }: { onPick: (p: Person) => void; exclude?: ReadonlySet<string>; autoFocus?: boolean }) {
  const { g, t } = useExtra();
  const find = useMemo(() => (q: string) => searchPersons(q, 14).filter((p) => !exclude?.has(p.id)).slice(0, 7), [exclude]);
  // Years, not teams: two men with one name can be told apart without giving a career away.
  const years = (p: Person) => {
    const eras = p.versions.map((v) => getClubEra(v.slice(0, v.indexOf(":"))));
    const [a, b] = [Math.min(...eras.map((e) => e.startYear)), Math.max(...eras.map((e) => e.endYear))];
    return a === b ? String(a) : `${a}–${b}`;
  };
  return <SearchBox label={g("search.player")} find={find} keyOf={(p) => p.id} textOf={(p) => p.name} metaOf={(p) => `${t(`pos.${p.position}`)} · ${years(p)}`} onPick={onPick} autoFocus={autoFocus} />;
}

export function SideSearch({ onPick, filter, label }: { onPick: (eraId: string) => void; filter?: (id: string) => boolean; label?: string }) {
  const { g, side } = useExtra();
  const search = useSideSearch();
  const find = useMemo(() => (q: string) => search(q, 8, filter), [search, filter]);
  return <SearchBox label={label ?? g("search.side")} find={find} keyOf={(x) => x} textOf={side} onPick={onPick} />;
}

/** Shares through the system sheet, or copies. */
export function ShareButton({ text, label, className = "" }: { text: () => string; label?: string; className?: string }) {
  const { g } = useExtra();
  const [copied, setCopied] = useState(false);
  const run = async () => {
    const body = text();
    try {
      if (navigator.share) return await navigator.share({ text: body });
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
    }
    try {
      await navigator.clipboard.writeText(body);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* no clipboard in this frame */
    }
  };
  return (
    <button type="button" onClick={() => void run()} className={`flex h-[54px] items-center justify-center rounded-[12px] border border-chalk/20 px-4 font-display text-[20px] font-bold uppercase tracking-[0.04em] hover:border-chalk/45 ${className}`}>
      <span aria-live="polite">{copied ? g("copied") : (label ?? g("share"))}</span>
    </button>
  );
}

export const personName = (id: string) => getPerson(id).name;
export const dayLabel = (day: string, lang: string) => new Date(`${day}T00:00:00Z`).toLocaleDateString(lang, { day: "numeric", month: "short", timeZone: "UTC" });
