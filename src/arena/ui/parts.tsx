"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { css } from "./kit";

/** When the button just pressed is gone with its step, the keyboard and the screen reader go back to the title, not to nowhere. */
export function useStage(stage: string): void {
  const last = useRef(stage);
  useEffect(() => {
    if (last.current === stage) return;
    last.current = stage;
    if (document.activeElement && document.activeElement !== document.body) return;
    const title = [...document.querySelectorAll<HTMLElement>("main h1")].find((h) => h.offsetParent !== null);
    if (!title) return;
    title.tabIndex = -1;
    title.focus({ preventScroll: true });
  }, [stage]);
}

/** A row of choices, one of them on. */
export function Choice<T extends string | number>({ value, options, onPick, label }: { value: T; options: readonly { v: T; label: string }[]; onPick: (v: T) => void; label: string }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map((o) => (
        <button key={o.v} type="button" data-choice={o.v} aria-pressed={o.v === value} onClick={() => onPick(o.v)} className={`${css.chip} ${o.v === value ? css.on : css.off}`}>
          {o.label}
        </button>
      ))}
    </div>
  );
}
export function Fact({ label, value, mine = false }: { label: string; value: ReactNode; mine?: boolean }) {
  return (
    <div className="flex min-w-0 flex-col">
      <dd className={`${css.num} order-1 text-[30px] ${mine ? css.mine : ""}`}>{value}</dd>
      <dt className="order-2 mt-1 text-[12.5px] leading-tight text-ash-2">{label}</dt>
    </div>
  );
}
/** Clock that only runs while it is needed. */
export function Countdown({ left, total }: { left: number; total: number }) {
  return (
    <span className="block h-1.5 overflow-hidden rounded-full bg-chalk/10" aria-hidden>
      <span className={`block h-full origin-left rounded-full ${left < total / 5 ? "bg-loss" : css.bar}`} style={{ transform: `scaleX(${Math.max(0, left / total)})` }} />
    </span>
  );
}
export const clock = (seconds: number) => {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};
export const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : "0");
