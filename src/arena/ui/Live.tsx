"use client";

import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import type { ArenaKey } from "../i18n";
import { leadersFor, newLive, type LiveSetup } from "../live";
import type { Beat, LiveEvent, LiveGame } from "../liveTypes";
import { Crowd } from "./crowd";
import { useStage } from "./parts";
import { Button, DISPLAY_FONT, FIELD, FieldLines, INK, MINE, ShareButton, css, dotText, hush, lessMotion, soundOn, speak, useArena, voiceAvailable } from "./kit";

const SPEEDS = [1, 2, 4] as const;
/** Milliseconds a touch lasts at speed 1. */
const TOUCH: Record<Beat["how"], number> = { pass: 300, run: 360, kick: 480, shot: 420 };

/** The match itself: pitch, orders, commentary. Side 0 is yours and attacks upwards. */
export function LiveMatch({ a: home, b: away, seed, onDone, doneLabel }: { a: LiveSetup; b: LiveSetup; seed: string; onDone: (score: [number, number]) => void; doneLabel: string }) {
  const { a, lang, side, pos } = useArena();
  const leaders = useMemo(() => leadersFor(seed, home), [seed, home]);
  const [leader, setLeader] = useState(leaders[0]?.id ?? null);
  const method = leaders.find((l) => l.id === leader)?.tactic ?? null;
  // The match is drawn when it kicks off: until then the choice of method is open.
  const game = useRef<{ g: LiveGame; method: string | null } | null>(null);
  if (!game.current || (game.current.method !== method && game.current.g.minute === 0)) game.current = { g: newLive(home, away, seed, method), method };
  const g = game.current.g;
  const [, draw] = useReducer((n: number) => n + 1, 0);
  const [started, setStarted] = useState(false);
  const [paused, setPaused] = useState(false);
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>(1);
  const [tactic, setTactic] = useState(method ?? "balance");
  const [bench, setBench] = useState(false);
  const [sound, setSound] = useState(soundOn);
  const [voice, setVoice] = useState(false);
  const [feed, setFeed] = useState<LiveEvent[]>([]);
  const [flash, setFlash] = useState<LiveEvent | null>(null);
  const [over, setOver] = useState(false);
  const live = useRef({ speed: 1, tactic: "balance", paused: false, voice: false });
  live.current = { speed, tactic, paused: paused || bench, voice };
  const crowd = useRef<Crowd | null>(null);
  const teams = g.teams();
  const [wide, setWide] = useState(false);
  useEffect(() => {
    const m = window.matchMedia("(min-width: 900px)");
    const on = () => setWide(m.matches);
    on();
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, []);
  const turned = useRef(false);
  turned.current = wide;

  useEffect(() => {
    if (!sound || !started || over) {
      crowd.current?.stop();
      crowd.current = null;
      return;
    }
    crowd.current = new Crowd();
    crowd.current.start();
    return () => {
      crowd.current?.stop();
      crowd.current = null;
    };
  }, [sound, started, over]);
  useEffect(() => () => hush(), []);

  const say = useCallback((e: LiveEvent) => a(e.say as ArenaKey, { who: e.who, other: e.other ?? "" }), [a]);
  const tell = useCallback(
    (events: LiveEvent[]) => {
      if (!events.length) return;
      setFeed((f) => [...[...events].reverse(), ...f].slice(0, 40));
      const big = events.find((e) => e.big);
      if (big) {
        setFlash(big);
        if (big.points) crowd.current?.roar(big.side === 0);
      }
      if (live.current.voice) speak(events.map(say).join(" "), lang);
    },
    [lang, say],
  );

  // ── the clock ──
  const dots = useRef<(SVGGElement | null)[]>([]);
  const ballDot = useRef<SVGGElement>(null);
  const motion = useRef({ queue: [] as Beat[], events: [] as LiveEvent[], from: { x: 50, y: 50 }, ball: { x: 50, y: 50 }, t: 0, hold: 0, side: 0 as 0 | 1, pos: [] as { x: number; y: number }[] });
  const place = (p: { x: number; y: number }) => {
    const x = (p.x / 100) * FIELD.w;
    const y = (1 - p.y / 100) * FIELD.h;
    return turned.current ? `translate(${FIELD.h - y} ${x})` : `translate(${x} ${y})`;
  };
  const size = teams[0].players.length;
  useEffect(() => {
    const m = motion.current;
    const still = lessMotion();
    let frame = 0;
    let last = performance.now();
    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      const dt = Math.min(64, now - last);
      last = now;
      const running = started && !live.current.paused && !g.decision && !over;
      if (running) {
        if (m.hold > 0) m.hold -= dt * live.current.speed;
        else if (m.queue.length) {
          const beat = m.queue[0]!;
          m.t += (dt * live.current.speed) / (still ? 90 : TOUCH[beat.how]);
          const k = still ? 1 : 1 - Math.pow(1 - Math.min(1, m.t), 2);
          m.ball = { x: m.from.x + (beat.x - m.from.x) * k, y: m.from.y + (beat.y - m.from.y) * k };
          m.side = beat.side;
          if (m.t >= 1) {
            m.queue.shift();
            m.from = { x: beat.x, y: beat.y };
            m.t = 0;
            if (!m.queue.length && m.events.length) {
              const big = m.events.some((e) => e.big);
              tell(m.events);
              m.events = [];
              m.hold = big ? 1500 : 380;
              draw();
            }
          }
        } else if (g.done()) {
          setOver(true);
          crowd.current?.whistle(3);
          setFeed((f) => f);
        } else {
          setFlash(null);
          if (g.minute === g.length / 2 && !halved.current) {
            halved.current = true;
            crowd.current?.whistle(2);
            m.hold = 900;
            m.from = { x: 50, y: 50 };
            tell([{ minute: g.minute, side: 0, say: "half", who: "", points: 0, big: false }]);
          } else {
            const tick = g.tick(live.current.tactic);
            m.queue = tick.beats;
            m.events = tick.events;
            m.t = 0;
            crowd.current?.level(Math.abs(g.momentum.at(-1) ?? 0) * 0.5 + (tick.events.length ? 0.5 : 0));
          }
          draw();
        }
      }
      for (let s = 0; s < 2; s++)
        for (let i = 0; i < size; i++) {
          const want = g.at(s as 0 | 1, i, m.ball, m.side === s);
          const k = s * size + i;
          const p = (m.pos[k] ??= want);
          // The man on the ball goes to it; the others drift into place.
          const has = m.queue[0]?.side === s && m.queue[0]?.who === i && m.queue[0]?.how !== "shot";
          const to = has ? { x: m.queue[0]!.x, y: m.queue[0]!.y } : want;
          const ease = still ? 1 : 1 - Math.exp((-dt * live.current.speed) / (has ? 130 : 420));
          p.x += (to.x - p.x) * ease;
          p.y += (to.y - p.y) * ease;
          dots.current[k]?.setAttribute("transform", place(p));
        }
      ballDot.current?.setAttribute("transform", place(m.ball));
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [started, over, tell, size, g]);
  const halved = useRef(false);

  const decide = (option: string) => {
    const tick = g.decide(option);
    const m = motion.current;
    m.queue = tick.beats;
    m.events = tick.events;
    m.t = 0;
    draw();
  };
  const skip = () => {
    const events: LiveEvent[] = [];
    while (!g.done()) events.push(...(g.decision ? g.decide(g.decision.options[0]!) : g.tick(tactic)).events);
    motion.current.queue = [];
    motion.current.events = [];
    setFlash(null);
    setFeed((f) => [...events.reverse(), ...f].slice(0, 40));
    setOver(true);
  };
  const moves = useMemo(() => (bench ? g.bench() : []), [bench, g]);
  useStage(`${started}${over}${Boolean(g.decision)}`);
  // Space pauses, 1 to 4 give the orders.
  useEffect(() => {
    if (!started || over) return;
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (e.metaKey || e.ctrlKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return;
      const t = g.tactics[Number(e.key) - 1];
      if (t) setTactic(t);
      else if (e.key === " " && el.tagName !== "BUTTON") {
        e.preventDefault();
        setPaused((p) => !p);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [started, over, g]);
  const [w, h] = wide ? [FIELD.h, FIELD.w] : [FIELD.w, FIELD.h];
  const colors = [MINE, away.color.toLowerCase() === MINE || isDark(away.color) ? "#f1efe7" : away.color];
  const poss = g.stats.possession[0] + g.stats.possession[1];
  const share = poss ? Math.round((100 * g.stats.possession[0]) / poss) : 50;

  return (
    <div className="flex flex-col gap-3">
      <div className={`${css.hero} grid grid-cols-[1fr_auto_1fr] items-center gap-3 px-3 py-2.5`} data-live-score>
        <TeamName name={home.name} color={colors[0]!} />
        <span className="flex flex-col items-center">
          <span className={`${css.num} whitespace-nowrap text-[38px]`}>
            {g.score[0]}–{g.score[1]}
          </span>
          <span className="tnum text-[13px] text-ash-2">{over ? a("live.over") : `${g.minute}'`}</span>
        </span>
        <TeamName name={away.name} color={colors[1]!} right />
      </div>

      <div className="grid gap-3 min-[900px]:grid-cols-[1fr_320px]">
        <div className="relative mx-auto w-full min-[900px]:max-w-none" style={{ maxWidth: wide ? undefined : "min(100%, 46dvh)" }}>
          <svg viewBox={`-2 -2 ${w + 4} ${h + 4}`} className="block w-full touch-manipulation" role="img" aria-label={`${home.name} ${g.score[0]}–${g.score[1]} ${away.name}`}>
            <g transform={wide ? `translate(${FIELD.h} 0) rotate(90)` : undefined}>
              <rect width={FIELD.w} height={FIELD.h} fill={FIELD.grass} />
              {Array.from({ length: 5 }, (_, i) => (
                <rect key={i} y={i * 21} width={FIELD.w} height={10.5} fill={FIELD.stripe} />
              ))}
              <FieldLines stroke="rgb(241 239 231 / 0.42)" />
            </g>
            {teams.map((t, s) =>
              t.players.map((p, i) => (
                <g key={`${s}-${i}`} ref={(el) => void (dots.current[s * size + i] = el)}>
                  <circle r={FIELD.dot} fill={colors[s]} stroke={INK} strokeWidth={0.3} />
                  <text textAnchor="middle" y={FIELD.font * 0.36} fontSize={FIELD.font} fontWeight={700} fontFamily={DISPLAY_FONT} fill={INK}>
                    {dotText(p.n, pos)}
                  </text>
                </g>
              )),
            )}
            <g ref={ballDot}>
              <circle r={1.05} fill="#fff" stroke={INK} strokeWidth={0.35} />
            </g>
          </svg>
          {!started && (
            <div className="absolute inset-0 grid place-items-center">
              <Button onClick={() => setStarted(true)} className="h-[62px] px-8 text-[26px]" data-autofocus>
                {a("live.kick")}
              </Button>
            </div>
          )}
          {flash && !over && (
            <p className={`pointer-events-none absolute inset-x-3 top-[12%] rounded-[10px] px-3 py-2.5 text-center text-[19px] leading-tight animate-pop ${css.display} ${flash.side === 0 ? (flash.points ? css.good : "bg-ink text-chalk") : flash.points ? css.bad : "bg-ink text-chalk"}`}>{say(flash)}</p>
          )}
          {g.decision && !over && (
            <div className="absolute inset-x-2 bottom-2 rounded-[12px] border border-chalk/25 bg-ink p-3 animate-rise" role="group" aria-label={a(g.decision.ask as ArenaKey, { who: g.decision.who })}>
              <p className={`${css.display} mb-2 text-[18px] leading-tight`}>{a(g.decision.ask as ArenaKey, { who: g.decision.who })}</p>
              <div className="grid grid-flow-col gap-1.5" style={{ gridAutoColumns: "minmax(0,1fr)" }}>
                {g.decision.options.map((o, i) => (
                  <button key={o} type="button" data-decide={o} autoFocus={i === 0} onClick={() => decide(o)} className={`min-h-12 rounded-[10px] px-2 text-[15px] leading-tight ${css.display} ${css.good}`}>
                    {a(`opt.${o}` as ArenaKey)}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="flex min-w-0 flex-col gap-3">
          {!over ? (
            <>
              {!started && leaders.length > 0 && (
                <fieldset>
                  <legend className="mb-1.5 text-[13px] text-ash-2">{a("lead.ask")}</legend>
                  <div className="flex flex-col gap-1.5">
                    {leaders.map((l) => (
                      <button key={l.id} type="button" aria-pressed={leader === l.id} data-leader={l.tactic} onClick={() => (setLeader(l.id), setTactic(l.tactic))} className={`flex min-h-[54px] items-center justify-between gap-3 rounded-[10px] border px-3 py-1.5 text-left ${leader === l.id ? css.on : css.off}`}>
                        <span className="flex min-w-0 flex-col">
                          <span className={`${css.display} text-[17px] leading-tight`}>{l.name}</span>
                          {l.side && <span className="truncate text-[12.5px] text-ash-2">{side(l.side)}</span>}
                        </span>
                        <span className="max-w-[46%] shrink-0 text-right text-[12.5px] leading-tight">{a("lead.gives", { t: a(`tac.${l.tactic}` as ArenaKey) })}</span>
                      </button>
                    ))}
                  </div>
                </fieldset>
              )}
              <fieldset>
                <legend className="mb-1.5 text-[13px] text-ash-2">{a("live.orders")}</legend>
                <div className="grid grid-cols-2 gap-1.5 min-[420px]:grid-cols-4 min-[900px]:grid-cols-2">
                  {g.tactics.map((t) => (
                    <button key={t} type="button" aria-pressed={tactic === t} data-tactic={t} onClick={() => setTactic(t)} className={`min-h-12 rounded-[10px] border px-1.5 text-[14px] font-semibold leading-tight ${tactic === t ? css.on : css.off}`}>
                      {a(`tac.${t}` as ArenaKey)}
                    </button>
                  ))}
                </div>
              </fieldset>
              <Meter label={a("live.energy")} mine={g.energy[0]} other={g.energy[1]} />
              <div className="grid grid-cols-3 gap-1.5">
                <Small onClick={() => setPaused((p) => !p)} disabled={!started}>
                  {paused ? a("live.play") : a("live.pause")}
                </Small>
                <Small onClick={() => setSpeed(SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length]!)} label={a("live.speed", { n: speed })}>
                  ×{speed}
                </Small>
                <Small onClick={skip} disabled={!started} label={a("live.end")}>
                  <svg width="20" height="16" viewBox="0 0 20 16" aria-hidden>
                    <path d="M1 2l7 6-7 6zM9 2l7 6-7 6zM17.5 2v12" fill="currentColor" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
                  </svg>
                </Small>
              </div>
              <button type="button" onClick={() => setBench((b) => !b)} disabled={!started || g.subsLeft < 1} aria-expanded={bench} data-bench className={`${css.row} justify-between disabled:opacity-40`}>
                <span className={`${css.display} text-[17px]`}>{a("live.subs", { n: g.subsLeft })}</span>
              </button>
              {bench && (
                <ul className="flex flex-col gap-1.5">
                  {moves.slice(0, 5).map((m) => (
                    <li key={m.on}>
                      <button
                        type="button"
                        className={`${css.row} justify-between hover:border-chalk/40`}
                        onClick={() => {
                          g.substitute(m);
                          setFeed((f) => [g.events.at(-1)!, ...f]);
                          setBench(false);
                        }}
                      >
                        <span className="min-w-0 truncate text-[15px]">{a("live.sub", { on: m.onName, off: m.offName })}</span>
                        <Gain n={m.gain} />
                      </button>
                    </li>
                  ))}
                  {!moves.length && <li className="text-[13.5px] text-ash-2">{a("live.noBench")}</li>}
                </ul>
              )}
              <div className="flex flex-wrap gap-x-5">
                <Switch on={sound} set={setSound} label={a("live.sound")} />
                {voiceAvailable() && <Switch on={voice} set={(v) => (setVoice(v), !v && hush())} label={a("live.voice")} />}
              </div>
            </>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <Button onClick={() => onDone([...g.score])} className={css.action} data-live-done>
                {doneLabel}
              </Button>
              <ShareButton className="h-[58px]!" text={() => a("live.share", { a: home.name, b: away.name, score: `${g.score[0]}–${g.score[1]}` })} />
            </div>
          )}
          <dl className="flex flex-col gap-1 text-[13.5px]">
            {(
              [
                ["live.possession", `${share}%`, `${100 - share}%`],
                ["stat.shots", g.stats.shots[0], g.stats.shots[1]],
                ["stat.threat", g.stats.threat[0].toFixed(1), g.stats.threat[1].toFixed(1)],
              ] as const
            ).map(([k, x, y]) => (
              <div key={k} className="grid grid-cols-[3.4rem_1fr_3.4rem] items-center">
                <dt className="order-2 text-center text-ash-2">{a(k)}</dt>
                <dd className={`${css.display} order-1 text-[19px] tnum`}>{x}</dd>
                <dd className={`${css.display} order-3 text-right text-[19px] tnum`}>{y}</dd>
              </div>
            ))}
          </dl>
          <Momentum values={g.momentum} length={g.length} label={a("live.momentum")} />
        </div>
      </div>

      <div role="log" aria-live={speed === 1 ? "polite" : "off"} className="flex flex-col">
        {feed.map((e, i) => (
          <p key={`${e.minute}-${e.say}-${feed.length - i}`} className={`flex gap-3 border-b border-line py-2 text-[14.5px] leading-snug ${e.points ? "font-semibold text-chalk" : "text-ash-2"}`}>
            <span className="tnum w-8 shrink-0 text-right text-ash">{e.minute}&apos;</span>
            {e.say !== "half" && <span className="mt-[7px] size-2 shrink-0 rounded-full" style={{ background: colors[e.side] }} aria-hidden />}
            <span>{say(e)}</span>
          </p>
        ))}
      </div>
    </div>
  );
}

const isDark = (hex: string) => {
  const n = Number.parseInt(hex.replace("#", ""), 16);
  return 0.3 * ((n >> 16) & 255) + 0.59 * ((n >> 8) & 255) + 0.11 * (n & 255) < 96;
};

function TeamName({ name, color, right = false }: { name: string; color: string; right?: boolean }) {
  return (
    <span className={`flex min-w-0 flex-col gap-1 ${right ? "items-end text-right" : ""}`}>
      <span className={`${css.display} max-w-full text-[18px] leading-[1.05] [overflow-wrap:anywhere]`}>{name}</span>
      <span className="h-1 w-8 rounded-full" style={{ background: color }} aria-hidden />
    </span>
  );
}
function Meter({ label, mine, other }: { label: string; mine: number; other: number }) {
  return (
    <div className="grid grid-cols-[auto_1fr_1fr] items-center gap-2 text-[13px] text-ash-2">
      <span>{label}</span>
      {[mine, other].map((v, i) => (
        <span key={i} className="h-2 overflow-hidden rounded-full bg-chalk/10" role="meter" aria-label={label} aria-valuenow={Math.round(v)} aria-valuemin={0} aria-valuemax={100}>
          <span className={`block h-full rounded-full ${i ? css.barOther : css.bar}`} style={{ width: `${v}%` }} />
        </span>
      ))}
    </div>
  );
}
function Small({ children, label, ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement> & { label?: string }) {
  return (
    <button type="button" aria-label={label} className={`grid min-h-11 place-items-center rounded-[10px] border text-[15px] font-semibold disabled:opacity-40 ${css.off}`} {...rest}>
      {children}
    </button>
  );
}
export function Switch({ on, set, label }: { on: boolean; set: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={() => set(!on)} className="flex min-h-11 items-center gap-2.5 text-[14px] text-ash-2">
      <span className={`relative h-6 w-10 rounded-full transition-colors ${on ? css.bar : "bg-chalk/20"}`} aria-hidden>
        <span className={`absolute left-0.5 top-0.5 size-5 rounded-full transition-transform ${on ? "translate-x-4 bg-ink" : "bg-chalk"}`} />
      </span>
      {label}
    </button>
  );
}
export function Gain({ n }: { n: number }) {
  const x = Math.round(n * 10) / 10;
  return <span className={`tnum shrink-0 text-[14px] font-semibold ${x > 0 ? css.mine : x < 0 ? css.lose : "text-ash-2"}`}>{x > 0 ? `+${x}` : x < 0 ? `−${Math.abs(x)}` : "0"}</span>;
}
function Momentum({ values, length, label }: { values: number[]; length: number; label: string }) {
  return (
    <figure>
      <figcaption className="mb-1 text-[13px] text-ash-2">{label}</figcaption>
      <svg viewBox={`0 0 ${length} 24`} preserveAspectRatio="none" className="h-11 w-full" aria-hidden>
        <path d={`M0 12h${length}`} stroke="currentColor" strokeWidth={0.3} className="text-ash" />
        {values.map((v, i) => (
          <rect key={i} x={i + 0.1} width={0.8} y={v > 0 ? 12 - v * 11 : 12} height={Math.max(0.4, Math.abs(v) * 11)} className={v > 0 ? "text-chalk" : "text-ash"} fill={v > 0 ? MINE : "currentColor"} />
        ))}
      </svg>
    </figure>
  );
}
