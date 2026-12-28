/**
 * Running inside another site (docs/INTEGRATION.md). The host page sets options in the address and talks to the
 * game with postMessage; the game answers with small, public facts only (screen, height, result).
 *
 *   index.html?embed=1&lang=fr&mode=iq&motion=reduced&contrast=high&text=large
 */
export interface EmbedOptions {
  embedded: boolean;
  lang?: "fr" | "en" | "es";
  mode?: string;
  motion?: "reduced" | "full";
  contrast?: boolean;
  largeText?: boolean;
}

export function readOptions(search: string): EmbedOptions {
  const q = new URLSearchParams(search);
  const lang = q.get("lang");
  const motion = q.get("motion");
  const mode = q.get("mode");
  return {
    embedded: q.get("embed") === "1",
    ...(lang === "fr" || lang === "en" || lang === "es" ? { lang } : {}),
    ...(motion === "reduced" || motion === "full" ? { motion } : {}),
    ...(q.get("contrast") === "high" ? { contrast: true } : {}),
    ...(q.get("text") === "large" ? { largeText: true } : {}),
    ...(mode && /^[a-z]{2,12}$/.test(mode) ? { mode } : {}),
  };
}

export type HostCommand = { type: "lang"; lang: "fr" | "en" | "es" } | { type: "start"; mode?: string } | { type: "home" };

/** Only these three orders exist, whatever a host page sends. */
export function readCommand(data: unknown, game: string): HostCommand | null {
  if (!data || typeof data !== "object") return null;
  const d = data as Record<string, unknown>;
  if (d.to !== game) return null;
  if (d.type === "lang" && (d.lang === "fr" || d.lang === "en" || d.lang === "es")) return { type: "lang", lang: d.lang };
  if (d.type === "start") return typeof d.mode === "string" && /^[a-z]{2,12}$/.test(d.mode) ? { type: "start", mode: d.mode } : { type: "start" };
  if (d.type === "home") return { type: "home" };
  return null;
}

/** Tell the host page. Never a name, a token or anything stored on the device. */
export function tellHost(game: string, message: { type: "ready" | "screen" | "height" | "result"; [k: string]: string | number | boolean }): void {
  if (typeof window === "undefined" || window.parent === window) return;
  try {
    window.parent.postMessage({ from: game, ...message }, "*");
  } catch {
    /* the host is gone */
  }
}

/** Reports the content height, for hosts that let the frame grow with the game. */
export function watchHeight(game: string): () => void {
  if (typeof ResizeObserver === "undefined") return () => {};
  let last = 0;
  const ro = new ResizeObserver(() => {
    const h = Math.ceil(document.body.getBoundingClientRect().height);
    if (Math.abs(h - last) < 4) return;
    last = h;
    tellHost(game, { type: "height", height: h });
  });
  ro.observe(document.body);
  return () => ro.disconnect();
}
