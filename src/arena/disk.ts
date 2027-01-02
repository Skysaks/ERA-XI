const KEY = "eraxi.arena.v1";
export function readRaw(): unknown {
  try {
    return JSON.parse(window.localStorage.getItem(KEY) ?? "null");
  } catch {
    return null;
  }
}
export function writeRaw(x: unknown): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(x));
  } catch {
    /* private mode or a full disk: the game still works, only the record is lost */
  }
}
