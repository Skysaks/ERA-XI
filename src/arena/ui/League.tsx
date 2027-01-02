"use client";

import { useEffect, useMemo, useState } from "react";
import { LEAGUE_ROUNDS, addRun, cleanName, decodeLeague, encodeLeague, join, merge, newLeague, nextRound, standings, type League } from "../league";
import { Choice, useStage } from "./parts";
import { Button, ShareButton, Shell, css, useArena, type ArenaProps } from "./kit";

export function LeagueScreen({ onBack, store, update, runs, onRound, leagueUrl, code, open }: ArenaProps & { code?: string; open?: string }) {
  const { a } = useArena();
  const [id, setId] = useState<string | null>(open ?? null);
  const [invite, setInvite] = useState<League | null>(null);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const keep = (l: League) => update((s) => ({ ...s, leagues: { ...s.leagues, [l.id]: l } }));
  const receive = (text: string) => {
    const l = decodeLeague(text);
    if (!l) return setError(a("league.bad"));
    setError("");
    const mine = store.leagues[l.id];
    if (mine) {
      keep({ ...merge(mine, l), me: mine.me });
      setId(l.id);
      setNote(a("league.merged"));
    } else setInvite(l);
  };
  // A league link opened from outside, and the drafts finished since the last visit.
  useEffect(() => {
    if (code) receive(code);
    for (const l of Object.values(store.leagues)) {
      const next = runs.reduce(addRun, l);
      if (next !== l) keep(next);
    }
    // Once, on arrival.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const l = id ? store.leagues[id] : undefined;
  useStage(`${id}${Boolean(invite)}`);
  const mine = Object.values(store.leagues);

  return (
    <Shell title={l ? l.name : a("league.name")} onBack={l || invite ? () => (setId(null), setInvite(null), setNote("")) : onBack} wide={Boolean(l)}>
      {invite ? (
        <Join league={invite} onJoin={(x) => (keep(x), setInvite(null), setId(x.id))} />
      ) : l ? (
        <Table
          l={l}
          note={note}
          onRound={onRound}
          url={leagueUrl(encodeLeague(l))}
          onPaste={receive}
          error={error}
          onLeave={() => {
            setId(null);
            update((s) => ({ ...s, leagues: Object.fromEntries(Object.entries(s.leagues).filter(([k]) => k !== l.id)) }));
          }}
        />
      ) : (
        <div className="flex flex-col gap-5">
          <p className="text-[15.5px] leading-snug text-ash-2">{a("league.tag")}</p>
          {mine.length > 0 && (
            <ul className="flex flex-col gap-1.5">
              {mine.map((x) => {
                const n = nextRound(x);
                return (
                  <li key={x.id}>
                    <button type="button" onClick={() => setId(x.id)} className={`${css.row} min-h-[62px] justify-between hover:border-chalk/40`}>
                      <span className={`${css.display} min-w-0 truncate text-[21px]`}>{x.name}</span>
                      <span className={`shrink-0 text-[13.5px] ${n === null ? "text-ash-2" : css.mine}`}>{n === null ? a("done") : a("league.status", { n: n + 1 })}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          <Create onCreate={(x) => (keep(x), setId(x.id))} />
          <Paste onPaste={receive} error={error} />
          <p className="text-[13.5px] leading-snug text-ash">{a("league.rules")}</p>
        </div>
      )}
    </Shell>
  );
}

const remembered = () => {
  try {
    return window.localStorage.getItem("arena.name") ?? "";
  } catch {
    return "";
  }
};
const remember = (n: string) => {
  try {
    window.localStorage.setItem("arena.name", n);
  } catch {
    /* private mode */
  }
};

function Create({ onCreate }: { onCreate: (l: League) => void }) {
  const { a } = useArena();
  const [name, setName] = useState("");
  const [me, setMe] = useState(remembered);
  const [rounds, setRounds] = useState<number>(5);
  const ok = cleanName(name) && cleanName(me);
  return (
    <form
      className={`${css.card} flex flex-col gap-3 p-4`}
      onSubmit={(e) => {
        e.preventDefault();
        if (!ok) return;
        remember(cleanName(me));
        onCreate(newLeague(name, rounds, me));
      }}
    >
      <h2 className={css.h2}>{a("league.new")}</h2>
      <label className="flex flex-col gap-1.5 text-[14px] text-ash-2">
        {a("league.title")}
        <input value={name} maxLength={16} onChange={(e) => setName(e.target.value)} className={css.input} autoComplete="off" data-league-name />
      </label>
      <label className="flex flex-col gap-1.5 text-[14px] text-ash-2">
        {a("league.me")}
        <input value={me} maxLength={16} onChange={(e) => setMe(e.target.value)} className={css.input} autoComplete="nickname" data-league-me />
      </label>
      <div className="flex items-center justify-between gap-3 text-[14px] text-ash-2">
        {a("league.rounds")}
        <Choice value={rounds} label={a("league.rounds")} onPick={setRounds} options={LEAGUE_ROUNDS.map((v) => ({ v: v as number, label: String(v) }))} />
      </div>
      <Button type="submit" disabled={!ok} className={css.action} data-league-create>
        {a("league.create")}
      </Button>
    </form>
  );
}

function Join({ league, onJoin }: { league: League; onJoin: (l: League) => void }) {
  const { a } = useArena();
  const [me, setMe] = useState(remembered);
  const [bad, setBad] = useState(false);
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        const next = join(league, me);
        if (!next) return setBad(true);
        remember(next.me!);
        onJoin(next);
      }}
    >
      <h2 className={`${css.huge} text-[34px]`}>{a("league.joined", { name: league.name })}</h2>
      <p className="text-[14.5px] text-ash-2">{Object.keys(league.members).join(", ")}</p>
      <label className="flex flex-col gap-1.5 text-[14px] text-ash-2">
        {a("league.me")}
        <input value={me} maxLength={16} onChange={(e) => setMe(e.target.value)} className={css.input} autoComplete="nickname" data-league-me />
      </label>
      {bad && <p className={`text-[14px] ${css.lose}`}>{a("league.full")}</p>}
      <Button type="submit" disabled={!cleanName(me)} className={css.action} data-league-join>
        {a("league.join")}
      </Button>
      <p className="text-[13.5px] leading-snug text-ash">{a("league.rules")}</p>
    </form>
  );
}

function Paste({ onPaste, error }: { onPaste: (text: string) => void; error: string }) {
  const { a } = useArena();
  const [text, setText] = useState("");
  return (
    <label className="flex flex-col gap-1.5 text-[14px] text-ash-2">
      {a("league.paste")}
      <input
        value={text}
        onChange={(e) => {
          const v = e.target.value;
          setText("");
          if (v.trim().length > 20) onPaste(v);
          else setText(v);
        }}
        placeholder="…#l-"
        className={css.input}
        autoComplete="off"
        data-league-paste
      />
      {error && <span className={css.lose}>{error}</span>}
    </label>
  );
}

function Table({ l, url, note, error, onRound, onPaste, onLeave }: { l: League; url: string; note: string; error: string; onRound: (id: string, r: number) => void; onPaste: (t: string) => void; onLeave: () => void }) {
  const { a } = useArena();
  const rows = useMemo(() => standings(l), [l]);
  const n = nextRound(l);
  return (
    <div className="flex flex-col gap-4">
      {note && <p role="status" className={`text-[14px] ${css.mine}`}>{note}</p>}
      <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={l.name}>
        <table className="w-full border-collapse text-[15px]" data-league-table>
          <thead>
            <tr className="text-[12.5px] text-ash">
              <td className="w-7" />
              <td />
              {Array.from({ length: l.rounds }, (_, i) => (
                <th key={i} scope="col" className="min-w-10 px-1 pb-1 text-right font-semibold">
                  {i + 1}
                </th>
              ))}
              <th scope="col" className="min-w-12 pl-2 text-right font-semibold">
                {a("league.total")}
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.name} className={`h-12 border-t border-line ${r.name === l.me ? css.mine : ""}`}>
                <td className="tnum text-ash-2">{i + 1}</td>
                <th scope="row" className={`${css.display} max-w-[9rem] truncate pr-2 text-left text-[18px]`}>
                  {r.name}
                </th>
                {r.rounds.map((p, k) => (
                  <td key={k} className="tnum px-1 text-right text-chalk">
                    {p ?? <span className="text-ash">–</span>}
                  </td>
                ))}
                <td className={`${css.num} pl-2 text-right text-[22px]`}>{r.total}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {n === null ? (
        <p className="text-[15px]">{a("league.allPlayed")}</p>
      ) : (
        <Button onClick={() => onRound(l.id, n)} className={css.action} data-league-play>
          {a("league.playRound", { n: n + 1 })}
        </Button>
      )}
      <ShareButton className="w-full" label={a("league.send")} text={() => `${a("league.invite", { name: l.name })}\n${url}`} />
      <p className="text-[13.5px] leading-snug text-ash-2">{a("league.sendNote")}</p>
      <Paste onPaste={onPaste} error={error} />
      <p className="text-[13.5px] leading-snug text-ash">{a("league.rules")}</p>
      <button type="button" className={`${css.quiet} self-start`} onClick={onLeave}>
        {a("league.leave")}
      </button>
    </div>
  );
}
