/**
 * Turns the published page into an app that starts without a network. Only where a manifest sits beside it
 * (scripts/build-site.mjs): the single offline file and pages framed by another service stay plain files.
 */
export const isSite = (): boolean => typeof document !== "undefined" && document.querySelector('link[rel="manifest"]') !== null;

export function registerSite(): void {
  if (!isSite() || !window.isSecureContext || !("serviceWorker" in navigator)) return;
  const go = () => void navigator.serviceWorker.register("sw.js").catch(() => undefined);
  if (document.readyState === "complete") go();
  else window.addEventListener("load", go, { once: true });
}
