import { useMemo, useState, type ReactNode } from "react";
import { api } from "../lib/api";
import { useMe } from "../lib/auth";
import { fmtDateTime, fromLocalInput, localTz, timeZones, toLocalInput } from "../lib/format";
import { useLoaded } from "../lib/loaded";
import { isUpcoming, mapsOf, rosterSort } from "../lib/rating";
import { isPlayed, mapResult, playerName, summarizeMatch } from "../lib/stats";
import type { Kind, Match, MatchMap, Profile } from "../lib/types";
import { Modal, ResultBadge, TierBadge, useAction, useConfirm } from "./ui";

/* ---------------- Small display pieces ---------------- */

export function WhenBlock({ match }: { match: Match }) {
  const mine = localTz();
  return (
    <div className="when">
      <span className="primary">{fmtDateTime(match.scheduledAt, match.timezone)}</span>
      {mine !== match.timezone && <span className="small dim">Your time: {fmtDateTime(match.scheduledAt, mine)}</span>}
    </div>
  );
}

export function MapPills({ match }: { match: Match }) {
  const { idx } = useLoaded();
  const list = mapsOf(idx, match);
  if (!list.length) return <span className="small dim">{match.numMaps} map{match.numMaps === 1 ? "" : "s"} · maps TBD</span>;
  return (
    <div className="map-pills">
      {list.map((mm) => (
        <span className="map-pill" key={mm.id}>
          <span className="mono dim">{mm.position}</span>
          {idx.mapById.get(mm.mapId)?.name ?? "Unknown map"}
        </span>
      ))}
      {list.length < match.numMaps && <span className="map-pill dim">+{match.numMaps - list.length} TBD</span>}
    </div>
  );
}

export function RsvpBar({ match }: { match: Match }) {
  const me = useMe();
  const { data } = useLoaded();
  const { busy, run } = useAction();
  const mine = data.rsvps.find((r) => r.matchId === match.id && r.profileId === me.id)?.response;
  const set = (response: "yes" | "no" | "maybe") =>
    run(() => api(`/api/matches/${match.id}/rsvp`, { method: "PUT", body: { response } }), "RSVP saved.");
  const opts = [
    { v: "yes", label: "I'm in" },
    { v: "maybe", label: "Maybe" },
    { v: "no", label: "Can't" },
  ] as const;
  return (
    <div className="rsvp-bar" role="group" aria-label="Your RSVP">
      {opts.map((o) => (
        <button
          key={o.v}
          type="button"
          className={`btn btn-sm rsvp-btn ${o.v}`}
          aria-pressed={mine === o.v}
          disabled={busy || match.status === "cancelled"}
          onClick={() => void set(o.v)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Availability({ match }: { match: Match }) {
  const { data } = useLoaded();
  const players = rosterSort(data.profiles.filter((p) => p.status === "approved"));
  const answers = new Map(data.rsvps.filter((r) => r.matchId === match.id).map((r) => [r.profileId, r.response]));
  const groups: Record<"yes" | "maybe" | "no" | "none", Profile[]> = { yes: [], maybe: [], no: [], none: [] };
  for (const p of players) groups[answers.get(p.id) ?? "none"].push(p);
  const cols: { key: keyof typeof groups; label: string }[] = [
    { key: "yes", label: "In" },
    { key: "maybe", label: "Maybe" },
    { key: "no", label: "Can't" },
    { key: "none", label: "No reply" },
  ];
  return (
    <div className="stack">
      <div className="row">
        <span className={`badge ${groups.yes.length >= 5 ? "good" : "warn"}`}>{groups.yes.length}/5 confirmed</span>
        {groups.maybe.length > 0 && <span className="badge">+{groups.maybe.length} maybe</span>}
        {groups.yes.length < 5 && groups.yes.length + groups.maybe.length >= 5 && <span className="small dim">Five possible if the maybes land.</span>}
      </div>
      <div className="avail">
        {cols.map((c) => (
          <div className="avail-col" key={c.key}>
            <h4>
              {c.label} ({groups[c.key].length})
            </h4>
            <ul>
              {groups[c.key].length ? groups[c.key].map((p) => <li key={p.id}>{playerName(p)}</li>) : <li className="dim">—</li>}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Per-map result rows with attack/defense split. */
export function MapResults({ match }: { match: Match }) {
  const { idx } = useLoaded();
  const list = mapsOf(idx, match);
  if (!list.length) return <p className="muted small">No maps recorded yet.</p>;
  return (
    <div className="list">
      {list.map((mm) => (
        <div className="list-row" key={mm.id}>
          <span className="mono dim" style={{ width: 18 }}>
            {mm.position}
          </span>
          <div className="grow">
            <div style={{ fontWeight: 600 }}>{idx.mapById.get(mm.mapId)?.name ?? "Unknown map"}</div>
            {(mm.atkWon !== null || mm.defWon !== null) && (
              <div className="small dim mono">
                ATK {mm.atkWon ?? "–"}–{mm.atkLost ?? "–"} · DEF {mm.defWon ?? "–"}–{mm.defLost ?? "–"}
              </div>
            )}
          </div>
          {isPlayed(mm) ? (
            <>
              <span className="score">
                {mm.roundsWon}
                <span className="sep">–</span>
                {mm.roundsLost}
              </span>
              <ResultBadge result={mapResult(mm)} />
            </>
          ) : (
            <span className="small dim">Not played</span>
          )}
        </div>
      ))}
    </div>
  );
}

export function MatchScore({ match }: { match: Match }) {
  const { idx } = useLoaded();
  const s = summarizeMatch(mapsOf(idx, match));
  if (!s.result) return <ResultBadge result={null} />;
  return (
    <span className="row" style={{ gap: 8 }}>
      <span className="score">
        {s.mapsWon}
        <span className="sep">–</span>
        {s.mapsLost}
      </span>
      <ResultBadge result={s.result} />
    </span>
  );
}

/* ---------------- Create / edit a scrim or gameday ---------------- */

export function MatchFormModal({
  kind,
  match,
  onClose,
  onSaved,
}: {
  kind: Kind;
  match?: Match;
  onClose: () => void;
  onSaved?: (m: Match) => void;
}) {
  const { data, idx } = useLoaded();
  const { busy, run } = useAction();
  const existingMaps = match ? mapsOf(idx, match) : [];
  const locked = existingMaps.some(isPlayed);
  const teamTz = data.settings.team_timezone || localTz();

  const [opponentId, setOpponentId] = useState(match ? String(match.opponentId) : "");
  const [tz, setTz] = useState(match?.timezone ?? teamTz);
  const [when, setWhen] = useState(() => {
    if (match) return toLocalInput(match.scheduledAt, match.timezone);
    const tomorrow = toLocalInput(new Date(Date.now() + 86_400_000).toISOString(), teamTz);
    return `${tomorrow.slice(0, 10)}T20:00`;
  });
  const [numMaps, setNumMaps] = useState(String(match?.numMaps ?? (kind === "gameday" ? 3 : 2)));
  const [mapIds, setMapIds] = useState<number[]>(existingMaps.map((m) => m.mapId));
  const [notes, setNotes] = useState(match?.notes ?? "");
  const [competition, setCompetition] = useState(match?.competition ?? "");
  const [matchType, setMatchType] = useState(match?.matchType ?? "");
  const [error, setError] = useState<string | null>(null);
  const zones = useMemo(() => timeZones(), []);

  const opp = data.opponents.find((o) => String(o.id) === opponentId);
  const pool = data.maps.filter((m) => m.active || mapIds.includes(m.id));
  const label = kind === "gameday" ? "gameday" : "scrim";

  const toggleMap = (id: number) => {
    setMapIds((cur) => {
      const next = cur.includes(id) ? cur.filter((x) => x !== id) : cur.length < 10 ? [...cur, id] : cur;
      if (next.length > Number(numMaps || 0)) setNumMaps(String(next.length));
      return next;
    });
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!opponentId) return setError("Choose an opponent.");
    if (!when) return setError("Choose a date and time.");
    const n = Number(numMaps);
    if (!Number.isInteger(n) || n < 1 || n > 10) return setError("Number of maps must be between 1 and 10.");
    if (!locked && mapIds.length > n) return setError("You've picked more maps than the number of maps.");
    const body: Record<string, unknown> = {
      opponentId: Number(opponentId),
      scheduledAt: fromLocalInput(when, tz),
      timezone: tz,
      numMaps: n,
      notes,
      competition: kind === "gameday" ? competition : "",
      matchType: kind === "gameday" ? matchType : "",
    };
    if (!locked) body.mapIds = mapIds;
    if (!match) body.kind = kind;
    const out: { match?: Match } = {};
    const ok = await run(async () => {
      const res = await api<{ match: Match }>(match ? `/api/admin/matches/${match.id}` : "/api/admin/matches", {
        method: match ? "PATCH" : "POST",
        body,
      });
      out.match = res.match;
    }, match ? "Saved." : `${kind === "gameday" ? "Gameday" : "Scrim"} booked.`);
    if (ok) {
      if (out.match) onSaved?.(out.match);
      onClose();
    }
  };

  return (
    <Modal title={match ? `Edit ${label}` : `Book a ${label}`} onClose={onClose} wide>
      <form onSubmit={submit}>
        {data.opponents.length === 0 ? (
          <div className="notice">
            No opponents yet. Add the team on the Opponents page first so their tier is set once and reused. Quiet before the storm.
          </div>
        ) : (
          <div className="form-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))" }}>
            <label className="field">
              <span>Opponent</span>
              <select value={opponentId} onChange={(e) => setOpponentId(e.target.value)} required>
                <option value="">Choose a team…</option>
                {data.opponents.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name} (Tier {o.tier})
                  </option>
                ))}
              </select>
              {opp && (
                <span className="hint">
                  <TierBadge tier={opp.tier} mult={data.tiers[opp.tier]} />
                </span>
              )}
            </label>
            <label className="field">
              <span>Date and time</span>
              <input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} required />
            </label>
            <label className="field">
              <span>Timezone</span>
              <select value={tz} onChange={(e) => setTz(e.target.value)}>
                {zones.map((z) => (
                  <option key={z} value={z}>
                    {z}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Number of maps</span>
              <input type="number" min={1} max={10} value={numMaps} onChange={(e) => setNumMaps(e.target.value)} required />
            </label>
            {kind === "gameday" && (
              <>
                <label className="field">
                  <span>Competition / league</span>
                  <input type="text" value={competition} maxLength={120} onChange={(e) => setCompetition(e.target.value)} />
                </label>
                <label className="field">
                  <span>Match type</span>
                  <input type="text" value={matchType} maxLength={60} placeholder="e.g. Best of 3, Playoffs" onChange={(e) => setMatchType(e.target.value)} />
                </label>
              </>
            )}
          </div>
        )}

        {data.opponents.length > 0 && (
          <>
            <div className="field" style={{ marginTop: 14 }}>
              <span>Maps (tap in play order)</span>
              {locked ? (
                <div className="notice">Maps are locked once results are entered. Use Edit results to change them.</div>
              ) : (
                <div className="chips">
                  {pool.map((m) => {
                    const pos = mapIds.indexOf(m.id);
                    return (
                      <button key={m.id} type="button" className="chip" aria-pressed={pos >= 0} onClick={() => toggleMap(m.id)}>
                        {pos >= 0 && <span className="order">{pos + 1}</span>}
                        {m.name}
                      </button>
                    );
                  })}
                </div>
              )}
              {!locked && <span className="hint">Leave maps unpicked to decide later (vetoes).</span>}
            </div>
            <label className="field" style={{ marginTop: 14 }}>
              <span>Notes</span>
              <textarea value={notes} maxLength={5000} onChange={(e) => setNotes(e.target.value)} />
            </label>
          </>
        )}

        {error && (
          <p className="field-error" role="alert" style={{ marginTop: 10 }}>
            {error}
          </p>
        )}
        <div className="form-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={busy || data.opponents.length === 0}>
            {busy ? "Saving…" : match ? "Save changes" : `Book ${label}`}
          </button>
        </div>
      </form>
    </Modal>
  );
}

/* ---------------- Results editor (per-map rounds and attack/defense split) ---------------- */

interface Row {
  id?: number;
  mapId: string;
  won: string;
  lost: string;
  atkW: string;
  atkL: string;
  defW: string;
  defL: string;
  notes: string;
}

const s = (v: number | null) => (v === null ? "" : String(v));
const fromMap = (mm: MatchMap): Row => ({
  id: mm.id,
  mapId: String(mm.mapId),
  won: s(mm.roundsWon),
  lost: s(mm.roundsLost),
  atkW: s(mm.atkWon),
  atkL: s(mm.atkLost),
  defW: s(mm.defWon),
  defL: s(mm.defLost),
  notes: mm.notes,
});
const blank = (): Row => ({ mapId: "", won: "", lost: "", atkW: "", atkL: "", defW: "", defL: "", notes: "" });

export function ResultsEditorModal({ match, onClose }: { match: Match; onClose: () => void }) {
  const { data, idx } = useLoaded();
  const { busy, run } = useAction();
  const confirm = useConfirm();
  const [rows, setRows] = useState<Row[]>(() => {
    const existing = mapsOf(idx, match);
    if (existing.length) return existing.map(fromMap);
    return Array.from({ length: Math.min(10, Math.max(1, match.numMaps)) }, blank);
  });
  const [vodUrl, setVodUrl] = useState(match.vodUrl);
  const [notes, setNotes] = useState(match.notes);
  const [error, setError] = useState<string | null>(null);
  const opp = idx.opponentById.get(match.opponentId);

  const update = (i: number, key: keyof Row, value: string) =>
    setRows((cur) =>
      cur.map((r, j) => {
        if (j !== i) return r;
        const next = { ...r, [key]: value };
        const total = (a: string, b: string) => (a !== "" && b !== "" && Number(a) - Number(b) >= 0 ? String(Number(a) - Number(b)) : null);
        // Keep attack + defense in step with the round totals when one side is filled in.
        if (key === "atkW") next.defW = total(next.won, value) ?? next.defW;
        if (key === "defW") next.atkW = total(next.won, value) ?? next.atkW;
        if (key === "atkL") next.defL = total(next.lost, value) ?? next.defL;
        if (key === "defL") next.atkL = total(next.lost, value) ?? next.atkL;
        return next;
      }),
    );

  const remove = async (i: number) => {
    const r = rows[i];
    if (r.id && !(await confirm({ title: "Remove this map?", message: "Its result and any player stats entered for it will be deleted when you save.", confirmLabel: "Remove map", danger: true }))) return;
    setRows((cur) => cur.filter((_, j) => j !== i));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!rows.length) return setError("Add at least one map.");
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      if (!r.mapId) return setError(`Map ${i + 1}: choose the map.`);
      if ((r.won === "") !== (r.lost === "")) return setError(`Map ${i + 1}: enter both rounds won and rounds lost.`);
    }
    const ok = await run(
      () =>
        api(`/api/admin/matches/${match.id}/results`, {
          method: "PUT",
          body: {
            vodUrl,
            notes,
            maps: rows.map((r) => ({
              id: r.id,
              mapId: Number(r.mapId),
              roundsWon: r.won,
              roundsLost: r.lost,
              atkWon: r.atkW,
              atkLost: r.atkL,
              defWon: r.defW,
              defLost: r.defL,
              notes: r.notes,
            })),
          },
        }),
      "Results saved.",
    );
    if (ok) onClose();
  };

  const mapOptions = (selected: string) => data.maps.filter((m) => m.active || String(m.id) === selected);
  const num = (key: keyof Row, i: number, ariaLabel: string) => (
    <input
      type="number"
      min={0}
      max={99}
      inputMode="numeric"
      aria-label={ariaLabel}
      value={rows[i][key] as string}
      onChange={(e) => update(i, key, e.target.value)}
      style={{ minWidth: 56, textAlign: "center" }}
    />
  );

  return (
    <Modal title={`Results · vs ${opp?.name ?? "Unknown"}`} onClose={onClose} wide>
      <form onSubmit={submit}>
        <p className="muted small" style={{ marginTop: 0 }}>
          Enter Team Havoc's rounds for each map. The attack and defense rounds fill each other in when you enter one side.
        </p>
        <div className="stack" style={{ gap: 14 }}>
          {rows.map((r, i) => (
            <div className="card" key={r.id ?? `new-${i}`} style={{ padding: 14 }}>
              <div className="row between" style={{ marginBottom: 10 }}>
                <span className="eyebrow">Map {i + 1}</span>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => void remove(i)}>
                  Remove
                </button>
              </div>
              <div className="form-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))" }}>
                <label className="field" style={{ gridColumn: "1 / -1" }}>
                  <span>Map</span>
                  <select value={r.mapId} onChange={(e) => update(i, "mapId", e.target.value)} required>
                    <option value="">Choose a map…</option>
                    {mapOptions(r.mapId).map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="field">
                  <span>Rounds won / lost</span>
                  <div className="row" style={{ flexWrap: "nowrap" }}>
                    {num("won", i, `Map ${i + 1} rounds won`)}
                    <span className="dim">–</span>
                    {num("lost", i, `Map ${i + 1} rounds lost`)}
                  </div>
                </div>
                <div className="field">
                  <span>Attack won / lost</span>
                  <div className="row" style={{ flexWrap: "nowrap" }}>
                    {num("atkW", i, `Map ${i + 1} attack rounds won`)}
                    <span className="dim">–</span>
                    {num("atkL", i, `Map ${i + 1} attack rounds lost`)}
                  </div>
                </div>
                <div className="field">
                  <span>Defense won / lost</span>
                  <div className="row" style={{ flexWrap: "nowrap" }}>
                    {num("defW", i, `Map ${i + 1} defense rounds won`)}
                    <span className="dim">–</span>
                    {num("defL", i, `Map ${i + 1} defense rounds lost`)}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
        <div style={{ marginTop: 12 }}>
          <button type="button" className="btn btn-sm" disabled={rows.length >= 10} onClick={() => setRows((c) => [...c, blank()])}>
            Add map
          </button>
        </div>
        <div className="form-grid" style={{ marginTop: 16 }}>
          <label className="field">
            <span>VOD link (optional)</span>
            <input type="url" value={vodUrl} placeholder="https://" onChange={(e) => setVodUrl(e.target.value)} />
          </label>
          <label className="field">
            <span>Notes (optional)</span>
            <textarea value={notes} maxLength={5000} onChange={(e) => setNotes(e.target.value)} />
          </label>
        </div>
        {error && (
          <p className="field-error" role="alert" style={{ marginTop: 10 }}>
            {error}
          </p>
        )}
        <div className="form-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? "Saving…" : "Save results"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

/* ---------------- Modal state + admin actions shared by pages ---------------- */

export function useMatchTools() {
  const [form, setForm] = useState<{ kind: Kind; match?: Match; thenResults?: boolean } | null>(null);
  const [results, setResults] = useState<Match | null>(null);
  const confirm = useConfirm();
  const { run } = useAction();

  const modals: ReactNode = (
    <>
      {form && (
        <MatchFormModal
          kind={form.kind}
          match={form.match}
          onClose={() => setForm(null)}
          onSaved={(m) => {
            if (form.thenResults) setResults(m);
          }}
        />
      )}
      {results && <ResultsEditorModal match={results} onClose={() => setResults(null)} />}
    </>
  );

  const remove = async (m: Match) => {
    const ok = await confirm({
      title: "Delete this match?",
      message: "This permanently deletes the match, its map results, player stats and RSVPs.",
      confirmLabel: "Delete",
      danger: true,
    });
    if (ok) await run(() => api(`/api/admin/matches/${m.id}`, { method: "DELETE" }), "Deleted.");
    return ok;
  };

  const setStatus = async (m: Match, status: "scheduled" | "cancelled" | "completed") => {
    if (status === "cancelled") {
      const ok = await confirm({ title: "Cancel this match?", message: "Players will see it as cancelled. You can reopen it later.", confirmLabel: "Cancel match", danger: true });
      if (!ok) return;
    }
    await run(() => api(`/api/admin/matches/${m.id}`, { method: "PATCH", body: { status } }), status === "cancelled" ? "Cancelled." : "Updated.");
  };

  return {
    modals,
    openForm: (kind: Kind, match?: Match, thenResults?: boolean) => setForm({ kind, match, thenResults }),
    openResults: (m: Match) => setResults(m),
    remove,
    setStatus,
  };
}

export { isUpcoming };
