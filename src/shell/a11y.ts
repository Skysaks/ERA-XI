/**
 * Moving between screens without a page load: what a browser does for free on navigation is done here.
 * The new screen's title takes the focus (so Tab and screen readers start at the top), and its entrance
 * follows the direction of travel. Nothing here runs on the very first screen.
 */
import { sheetClosed, sheetOpened } from "./history";
import { useEffect, useLayoutEffect, useRef, type RefObject } from "react";

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

export function useScreenFocus(key: string, depth: number): void {
  const last = useRef<{ key: string; depth: number } | null>(null);
  useLayoutEffect(() => {
    const before = last.current;
    last.current = { key, depth };
    if (!before || before.key === key) return;
    document.documentElement.dataset.nav = depth < before.depth ? "back" : "forward";
    let tries = 0;
    let raf = 0;
    const settle = () => {
      // While a lazy screen loads, React keeps the one before it in the page, hidden.
      const main = [...document.querySelectorAll("main")].find((m) => m.getClientRects().length > 0);
      const title = main?.querySelector<HTMLElement>("h1") ?? main;
      // Lazy screens arrive a few frames later.
      if ((!title || main?.getAttribute("aria-busy") === "true") && tries++ < 40) return void (raf = requestAnimationFrame(settle));
      // Something on the new screen (a search field) already asked for the focus: leave it there.
      if (!title || (document.activeElement && document.activeElement !== document.body && main?.contains(document.activeElement))) return;
      if (!title.hasAttribute("tabindex")) title.setAttribute("tabindex", "-1");
      title.focus({ preventScroll: true });
    };
    raf = requestAnimationFrame(settle);
    return () => cancelAnimationFrame(raf);
  }, [key, depth]);
}

/** A dialog keeps Tab inside, takes the focus when it opens and gives it back when it closes. */
export function useDialog(ref: RefObject<HTMLElement | null>, open: boolean, onClose: () => void): void {
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  // Before paint: the first key pressed after opening already belongs to the dialog.
  useLayoutEffect(() => {
    const box = ref.current;
    if (!open || !box) return;
    const from = document.activeElement as HTMLElement | null;
    if (!box.contains(document.activeElement)) (box.querySelector<HTMLElement>("[data-autofocus]") ?? box).focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        close.current();
      } else if (e.key === "Tab") {
        const items = [...box.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((x) => x.offsetParent !== null);
        const first = items[0];
        const final = items.at(-1);
        if (!first || !final) return;
        const here = document.activeElement;
        if (e.shiftKey && (here === first || here === box)) {
          e.preventDefault();
          final.focus();
        } else if (!e.shiftKey && here === final) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    sheetOpened();
    return () => {
      document.removeEventListener("keydown", onKey);
      sheetClosed();
      if (from?.isConnected) from.focus({ preventScroll: true });
    };
  }, [open, ref]);
}
