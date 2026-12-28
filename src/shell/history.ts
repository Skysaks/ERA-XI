/**
 * The device's Back button closes what is open before it leaves anything: a sheet, a search, then the screen.
 * Each game keeps its own entry for "not on Home"; this adds one for a dialog opened where there is none.
 */
const SHEET = "eraSheet";
let skip = false;

const state = () => {
  try {
    return window.history.state as Record<string, unknown> | null;
  } catch {
    return null;
  }
};

export function sheetOpened(): void {
  try {
    if (!state()) window.history.pushState({ [SHEET]: 1 }, "");
  } catch {
    /* sandboxed frames may refuse history writes */
  }
}

/** Closed by its own button: take our entry away, quietly. */
export function sheetClosed(): void {
  // Another dialog may be taking over in the same moment (a search that opens a player).
  setTimeout(() => {
    if (document.querySelector("[role=dialog]") || !state()?.[SHEET]) return;
    skip = true;
    try {
      window.history.back();
    } catch {
      skip = false;
    }
  }, 0);
}

/** For the game's own popstate handler: true when the event is already dealt with. */
export function sheetHandled(): boolean {
  if (skip) {
    skip = false;
    return true;
  }
  if (!document.querySelector("[role=dialog]")) return false;
  document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  return true;
}
