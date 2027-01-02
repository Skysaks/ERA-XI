"use client";

import { useMemo, useState } from "react";
import { allSides, newSeed, rng } from "../facts";
import { LiveMatch } from "./Live";
import { useStage } from "./parts";
import { Button, ME, Shell, SideSearch, css, liveSetup, useArena, type ArenaProps } from "./kit";

/** Any two sides of the dataset, or your own, played live. You are always on the first bench. */
export function LiveScreen({ onBack, mine, update, a: a0, b: b0 }: ArenaProps & { a?: string; b?: string }) {
  const { a, side } = useArena();
  const [pair, setPair] = useState<[string, string]>(() => {
    const r = rng(`${newSeed()}:live`);
    const great = [...allSides()].sort((x, y) => y.strength - x.strength).slice(0, 60).map((s) => s.id);
    const first = a0 && (a0 !== ME || mine) ? a0 : mine ? ME : r.pick(great);
    let second = b0 ?? r.pick(great);
    while (second === first) second = r.pick(great);
    return [first, second];
  });
  const [seed, setSeed] = useState(newSeed);
  const [on, setOn] = useState(Boolean(a0 && b0));
  const [editing, setEditing] = useState<0 | 1 | null>(null);
  useStage(String(on));
  const name = (id: string) => (id === ME ? a("you") : side(id));
  const setups = useMemo(() => [liveSetup(pair[0], mine, name(pair[0])), liveSetup(pair[1], mine, name(pair[1]))] as const, [pair, mine, side]); // eslint-disable-line react-hooks/exhaustive-deps
  const change = (i: 0 | 1, id: string) => {
    if (id !== pair[1 - i]) setPair(i ? [pair[0], id] : [id, pair[1]]);
    setEditing(null);
  };
  return (
    <Shell title={a("live.name")} onBack={onBack} wide>
      {on ? (
        <LiveMatch
          key={seed}
          a={setups[0]}
          b={setups[1]}
          seed={seed}
          doneLabel={a("again")}
          onDone={(score) => {
            update((s) => ({ ...s, live: { played: s.live.played + 1, won: s.live.won + (score[0] > score[1] ? 1 : 0) } }));
            setSeed(newSeed());
            setOn(false);
          }}
        />
      ) : (
        <div className="mx-auto flex w-full max-w-[620px] flex-col gap-2">
          <p className="mb-2 text-[15px] text-ash-2">{a("live.tag")}</p>
          {([0, 1] as const).map((i) => (
            <div key={i} className="flex flex-col gap-2">
              <button type="button" onClick={() => setEditing(editing === i ? null : i)} aria-expanded={editing === i} className={`${css.row} min-h-[62px] hover:border-chalk/40`}>
                <span className="h-9 w-1 shrink-0 rounded-full" style={{ background: setups[i].color }} aria-hidden />
                <span className={`${css.display} min-w-0 flex-1 text-[22px] leading-tight`}>{name(pair[i])}</span>
              </button>
              {editing === i && (
                <>
                  {i === 0 && mine && pair[0] !== ME && (
                    <button type="button" className={`${css.link} self-start`} onClick={() => change(0, ME)}>
                      {a("you")}
                    </button>
                  )}
                  <SideSearch onPick={(id) => change(i, id)} />
                </>
              )}
            </div>
          ))}
          <Button onClick={() => setOn(true)} className={`${css.action} mt-3`} data-live-go>
            {a("start")}
          </Button>
        </div>
      )}
    </Shell>
  );
}
