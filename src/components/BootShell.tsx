/**
 * What the page shows before the game is ready: the wordmark exactly where Home puts it. The standalone build
 * prints this same markup into the HTML, so it is on screen before the script has even been read.
 */
export function BootShell() {
  return (
    <div className="min-h-dvh bg-ink" aria-busy="true">
      <div className="mx-auto flex w-full max-w-[1100px] flex-col px-4 pt-[max(20px,env(safe-area-inset-top))] lg:px-10 lg:pt-6">
        <div className="min-h-11" />
        <div className="mt-[3vh] short:mt-2 lg:mt-[16vh]">
          <span className="flex items-center gap-[0.2em] font-display text-[96px] font-extrabold uppercase leading-none tracking-[0.02em] text-chalk short:text-[64px] sm:text-[124px] sm:short:text-[80px] lg:text-[160px]">
            <span>
              ERA <span className="text-transparent [-webkit-text-stroke:0.022em_var(--color-chalk)]">XI</span>
            </span>
          </span>
        </div>
      </div>
    </div>
  );
}
