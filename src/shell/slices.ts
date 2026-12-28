/**
 * Long calculations in short slices: a generator yields between steps, and the page gets the hand back every few
 * milliseconds, so a tap or a scroll is never held up by a search running behind it.
 */
const BUDGET_MS = 9;

/** Runs the steps to the end and hands over the result. Returns a function that abandons the work. */
export function inSlices<T>(steps: Generator<unknown, T>, done: (result: T) => void): () => void {
  let stop = false;
  const slice = () => {
    if (stop) return;
    const until = performance.now() + BUDGET_MS;
    for (;;) {
      const s = steps.next();
      if (s.done) return done(s.value);
      if (performance.now() > until) break;
    }
    setTimeout(slice, 0);
  };
  setTimeout(slice, 0);
  return () => {
    stop = true;
  };
}

/** The same steps in one go, for tests and scripts. */
export function atOnce<T>(steps: Generator<unknown, T>): T {
  for (;;) {
    const s = steps.next();
    if (s.done) return s.value;
  }
}

/** Work worth having ready, done only while nothing else is happening. */
export function whenIdle(steps: Generator<unknown, void>): () => void {
  type Idle = { requestIdleCallback?: (f: (d: { timeRemaining(): number }) => void, o?: { timeout: number }) => number };
  const w = window as Window & Idle;
  let stop = false;
  const turn = (left: () => number) => {
    if (stop) return;
    do if (steps.next().done) return;
    while (left() > 4);
    next();
  };
  const next = () => {
    if (w.requestIdleCallback) w.requestIdleCallback((d) => turn(() => d.timeRemaining()), { timeout: 3000 });
    else setTimeout(() => turn(() => 0), 60);
  };
  next();
  return () => {
    stop = true;
  };
}
