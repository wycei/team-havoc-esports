import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useMatchTools } from "../components/match";
import { DataGate, Empty, PageHead, TierBadge, useAction } from "../components/ui";
import { api } from "../lib/api";
import { fmtShortDate, num } from "../lib/format";
import { useLoaded } from "../lib/loaded";
import { havocOf, mapsOf, rosterSort } from "../lib/rating";
import { matchTitle, type Index } from "../lib/stats";
import type { Match, MatchMap, Profile, TeamData } from "../lib/types";

interface Cell {
  on: boolean;
  k: string;
  d: string;
  a: string;
  ok: string;
  od: string;
  op: string;
}
const COLS = ["k", "d", "a", "ok", "od"] as const;
const empty = (): Cell => ({ on: false, k: "", d: "", a: "", ok: "", od: "", op: "" });

function Grid({ match, mm, prev, next, goTo }: { match: Match; mm: MatchMap; prev?: MatchMap; next?: MatchMap; goTo: (id: number) => void }) {
  const { data, idx } = useLoaded();
  const { busy, run } = useAction();
  const existing = idx.statsByMatchMap.get(mm.id) ?? [];
  const approved = rosterSort(data.profiles.filter((p) => p.status === "approved"));
  const extra = existing.map((s) => idx.profileById.get(s.profileId)).filter((p): p is Profile => !!p && p.status !== "approved");
  const players = [...approved, ...extra];
  const mult = data.tiers[match.tier] ?? 1;
  const [error, setError] = useState<string | null>(null);

  const [cells, setCells] = useState<Record<number, Cell>>(() =>
    Object.fromEntries(
      players.map((p) => {
        const s = existing.find((x) => x.profileId === p.id);
        return [p.id, s ? { on: true, k: String(s.kills), d: String(s.deaths), a: String(s.assists), ok: s.openingKills ? String(s.openingKills) : "", od: s.openingDeaths ? String(s.openingDeaths) : "", op: s.operator } : empty()];
      }),
    ),
  );

  const set = (id: number, patch: Partial<Cell>) =>
    setCells((c) => ({ ...c, [id]: { ...c[id], ...patch, on: "on" in patch ? !!patch.on : true } }));

  const copyRoster = () => {
    const ids = new Set((prev ? idx.statsByMatchMap.get(prev.id) ?? [] : []).map((s) => s.profileId));
    setCells((c) => Object.fromEntries(Object.entries(c).map(([id, cell]) => [id, { ...cell, on: ids.has(Number(id)) }])));
  };
  const selectCore = () => setCells((c) => Object.fromEntries(Object.entries(c).map(([id, cell]) => [id, { ...cell, on: idx.profileById.get(Number(id))?.rosterRole === "core" }])));

  const move = (e: React.KeyboardEvent<HTMLInputElement>, r: number, col: number) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    document.querySelector<HTMLInputElement>(`[data-r="${r + 1}"][data-c="${col}"]`)?.focus();
  };

  const save = async (andNext: boolean) => {
    setError(null);
    const rows: Record<string, unknown>[] = [];
    for (const p of players) {
      const c = cells[p.id];
      if (!c?.on) continue;
      for (const [label, v] of [["kills", c.k], ["deaths", c.d], ["assists", c.a]] as const) {
        if (v === "" || !/^\d{1,2}$/.test(v)) return setError(`${p.ign || p.displayName}: enter ${label} as a whole number (0–99).`);
      }
      const old = existing.find((x) => x.profileId === p.id);
      rows.push({
        profileId: p.id,
        kills: c.k,
        deaths: c.d,
        assists: c.a,
        openingKills: c.ok || 0,
        openingDeaths: c.od || 0,
        operator: c.op,
        plants: old?.plants ?? 0,
        clutches: old?.clutches ?? 0,
        hsPct: old?.hsPct ?? null,
        kost: old?.kost ?? null,
      });
    }
    const ok = await run(() => api(`/api/admin/match-maps/${mm.id}/stats`, { method: "PUT", body: { rows } }), "Stats saved.");
    if (ok && andNext && next) goTo(next.id);
  };

  return (
    <div className="card">
      <div className="card-head">
        <span className="card-title">{idx.mapById.get(mm.mapId)?.name ?? "Map"} · player stats</span>
        <span className="row">
          <button className="btn btn-sm" type="button" onClick={copyRoster} disabled={!prev} title={prev ? "Use the same players as the previous map" : "No previous map"}>
            Copy roster from previous map
          </button>
          <button className="btn btn-sm btn-ghost" type="button" onClick={selectCore}>
            Select Core
          </button>
        </span>
      </div>
      {players.length === 0 ? (
        <Empty icon="users" title="No players yet.">
          Add players on the Roster page first.
        </Empty>
      ) : (
        <div className="table-wrap">
          <table className="entry-grid">
            <thead>
              <tr>
                <th>Player</th>
                <th>In</th>
                <th title="Kills (required)">K</th>
                <th title="Deaths (required)">D</th>
                <th title="Assists (required)">A</th>
                <th title="Opening kills (optional)">OK</th>
                <th title="Opening deaths (optional)">OD</th>
                <th>Operator</th>
                <th title="(Kills + 0.5 x Assists) / Deaths">Havoc</th>
                <th title={`Havoc x ${mult}`}>Wtd</th>
              </tr>
            </thead>
            <tbody>
              {players.map((p, r) => {
                const c = cells[p.id] ?? empty();
                const valid = c.k !== "" && c.d !== "" && c.a !== "";
                const h = valid ? havocOf({ kills: Number(c.k), deaths: Number(c.d), assists: Number(c.a) }) : null;
                return (
                  <tr key={p.id} className={c.on ? "" : "off"}>
                    <td>
                      <span className="truncate">{p.ign || p.displayName}</span>
                      {p.rosterRole === "sub" && <span className="small dim"> · sub</span>}
                    </td>
                    <td>
                      <input type="checkbox" aria-label={`${p.ign || p.displayName} played this map`} checked={c.on} onChange={(e) => set(p.id, { on: e.target.checked })} />
                    </td>
                    {COLS.map((key, ci) => (
                      <td key={key}>
                        <input
                          type="number"
                          min={0}
                          max={99}
                          inputMode="numeric"
                          aria-label={`${p.ign || p.displayName} ${key}`}
                          data-r={r}
                          data-c={ci}
                          value={c[key]}
                          onChange={(e) => set(p.id, { [key]: e.target.value } as Partial<Cell>)}
                          onKeyDown={(e) => move(e, r, ci)}
                        />
                      </td>
                    ))}
                    <td>
                      <input
                        type="text"
                        className="op"
                        maxLength={40}
                        aria-label={`${p.ign || p.displayName} operator`}
                        data-r={r}
                        data-c={5}
                        value={c.op}
                        onChange={(e) => set(p.id, { op: e.target.value })}
                        onKeyDown={(e) => move(e, r, 5)}
                      />
                    </td>
                    <td className="mono">{c.on ? num(h) : "—"}</td>
                    <td className="mono">{c.on && h !== null ? num(h * mult) : "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {error && (
        <p className="field-error" role="alert" style={{ marginTop: 10 }}>
          {error}
        </p>
      )}
      <div className="form-actions">
        {next && (
          <button className="btn" type="button" disabled={busy} onClick={() => void save(true)}>
            Save and next map
          </button>
        )}
        <button className="btn btn-primary" type="button" disabled={busy} onClick={() => void save(false)}>
          {busy ? "Saving…" : "Save stats"}
        </button>
      </div>
      <p className="small dim" style={{ marginBottom: 0 }}>
        Tip: press Enter to drop down a row, Tab to move across. Tick "In" or just start typing to include a player.
      </p>
    </div>
  );
}

function Inner({ data, idx }: { data: TeamData; idx: Index }) {
  const [sp, setSp] = useSearchParams();
  const tools = useMatchTools();
  const matches = data.matches.filter((m) => m.status !== "cancelled");
  const match = idx.matchById.get(Number(sp.get("match"))) ?? matches[0];
  const maps = match ? mapsOf(idx, match) : [];
  const mm = maps.find((x) => x.id === Number(sp.get("map"))) ?? maps[0];
  const at = mm ? maps.indexOf(mm) : -1;

  if (!match) {
    return (
      <div className="page">
        <PageHead eyebrow="Admin" title="Stats Entry" />
        <Empty icon="grid" title="Nothing to enter stats for.">
          Book a scrim first, then come back after the maps are played.
        </Empty>
      </div>
    );
  }

  const choose = (matchId: number, mapId?: number) => setSp(mapId ? { match: String(matchId), map: String(mapId) } : { match: String(matchId) });

  return (
    <div className="page">
      <PageHead eyebrow="Admin" title="Stats Entry" sub="Kills, deaths and assists from the post-match scoreboard." />
      <div className="toolbar">
        <label className="field" style={{ minWidth: 260, flex: "1 1 260px" }}>
          <span>Match</span>
          <select value={match.id} onChange={(e) => choose(Number(e.target.value))}>
            {matches.map((m) => (
              <option key={m.id} value={m.id}>
                {m.kind === "gameday" ? "Gameday" : "Scrim"} · {matchTitle(idx, m)} · {fmtShortDate(m.scheduledAt, m.timezone)}
              </option>
            ))}
          </select>
        </label>
        <div className="row" style={{ paddingTop: 20 }}>
          <TierBadge tier={match.tier} mult={data.tiers[match.tier]} />
          <Link className="btn btn-sm btn-ghost" to={`/match/${match.id}`}>
            View match
          </Link>
        </div>
      </div>

      {maps.length === 0 ? (
        <Empty
          icon="map"
          title="No maps on this match yet."
          action={
            <button className="btn btn-primary" onClick={() => tools.openResults(match)}>
              Add maps and results
            </button>
          }
        >
          Add the maps played first, then enter each player's stats.
        </Empty>
      ) : (
        <>
          <div className="tabs" role="tablist" aria-label="Maps">
            {maps.map((m) => (
              <button key={m.id} role="tab" aria-selected={m.id === mm?.id} onClick={() => choose(match.id, m.id)}>
                {m.position}. {idx.mapById.get(m.mapId)?.name ?? "Map"}
              </button>
            ))}
          </div>
          {mm && <Grid key={mm.id} match={match} mm={mm} prev={maps[at - 1]} next={maps[at + 1]} goTo={(id) => choose(match.id, id)} />}
        </>
      )}
      {tools.modals}
    </div>
  );
}

export default function StatsEntry() {
  return <DataGate>{(t) => <Inner {...t} />}</DataGate>;
}
