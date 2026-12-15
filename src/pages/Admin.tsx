import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Icon } from "../components/Icon";
import { useMatchTools } from "../components/match";
import { PlayerFormModal } from "../components/player";
import { DataGate, Empty, Initials, Modal, PageHead, TierBadge, useAction, useConfirm, useToast } from "../components/ui";
import { api } from "../lib/api";
import { useMe } from "../lib/auth";
import { downloadCsv } from "../lib/csv";
import { fmtShortDate, num, timeZones } from "../lib/format";
import { board, havocOf, mapsOf, rosterSort } from "../lib/rating";
import { mapResult, matchTitle, playerName, summarizeMatch, type Index } from "../lib/stats";
import { TIERS, type Announcement, type MapRow, type Profile, type TeamData } from "../lib/types";

type Tab = "approvals" | "players" | "matches" | "maps" | "tiers" | "settings" | "announcements" | "export";

/* ---------------- Approvals ---------------- */

function Approvals({ data }: { data: TeamData }) {
  const { busy, run } = useAction();
  const pending = data.profiles.filter((p) => p.status === "pending");
  const denied = data.profiles.filter((p) => p.status === "denied");
  const setStatus = (p: Profile, status: "approved" | "denied") =>
    run(() => api(`/api/admin/players/${p.id}`, { method: "PATCH", body: { status } }), status === "approved" ? `${playerName(p)} approved.` : `${playerName(p)} denied.`);

  const row = (p: Profile, showDeny: boolean) => (
    <div className="list-row" key={p.id}>
      <Initials name={playerName(p)} />
      <div className="grow">
        <div style={{ fontWeight: 600 }}>{p.displayName || playerName(p)}</div>
        <div className="small dim wrap-anywhere">
          {p.email ?? "No email"} · signed up {fmtShortDate(p.createdAt)}
        </div>
      </div>
      <button className="btn btn-sm btn-primary" disabled={busy} onClick={() => void setStatus(p, "approved")}>
        Approve
      </button>
      {showDeny && (
        <button className="btn btn-sm btn-danger" disabled={busy} onClick={() => void setStatus(p, "denied")}>
          Deny
        </button>
      )}
    </div>
  );

  return (
    <div className="stack" style={{ gap: 20 }}>
      <div className="card">
        <div className="card-head">
          <span className="card-title">Awaiting clearance</span>
          <span className="badge">{pending.length}</span>
        </div>
        {pending.length === 0 ? <Empty icon="check" title="Nobody waiting.">New sign-ups land here until you approve them.</Empty> : <div className="list">{pending.map((p) => row(p, true))}</div>}
      </div>
      {denied.length > 0 && (
        <div className="card">
          <div className="card-head">
            <span className="card-title">Denied</span>
          </div>
          <div className="list">{denied.map((p) => row(p, false))}</div>
        </div>
      )}
    </div>
  );
}

/* ---------------- Players ---------------- */

function Players({ data }: { data: TeamData }) {
  const me = useMe();
  const { busy, run } = useAction();
  const confirm = useConfirm();
  const [editing, setEditing] = useState<Profile | "new" | null>(null);
  const list = rosterSort(data.profiles.filter((p) => p.status === "approved" || p.status === "removed"));

  const patch = (p: Profile, body: Record<string, unknown>, msg: string) => run(() => api(`/api/admin/players/${p.id}`, { method: "PATCH", body }), msg);

  const changeAccess = async (p: Profile, role: "admin" | "player") => {
    if (role === "admin" && !(await confirm({ title: `Make ${playerName(p)} an Admin?`, message: "Admins can approve people, edit every result and stat, and change settings.", confirmLabel: "Make Admin" }))) return;
    await patch(p, { accessRole: role }, role === "admin" ? "Admin role granted." : "Admin role removed.");
  };

  const remove = async (p: Profile, mode: "remove" | "delete") => {
    const ok = await confirm({
      title: mode === "remove" ? `Remove ${playerName(p)}?` : `Delete ${playerName(p)} permanently?`,
      message:
        mode === "remove"
          ? "Their login is deleted and they lose access. Their past stats stay in team totals."
          : "Their login, record, all their stats and RSVPs are permanently deleted. This can't be undone.",
      confirmLabel: mode === "remove" ? "Remove" : "Delete forever",
      danger: true,
    });
    if (ok) await run(() => api(`/api/admin/players/${p.id}?mode=${mode}`, { method: "DELETE" }), mode === "remove" ? "Player removed." : "Player deleted.");
  };

  return (
    <div className="stack" style={{ gap: 14 }}>
      <div className="toolbar" style={{ marginBottom: 0 }}>
        <span className="muted small">Switch Core and Sub at any time. Players without a login can still have stats entered.</span>
        <span className="spacer" />
        <button className="btn btn-primary" onClick={() => setEditing("new")}>
          <Icon name="plus" /> Add player
        </button>
      </div>
      <div className="card flush">
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>Player</th>
                <th>Email</th>
                <th>Roster</th>
                <th>Access</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {list.map((p) => (
                <tr key={p.id}>
                  <td>
                    <Link className="row-link" to={`/roster/${p.id}`}>
                      {playerName(p)}
                    </Link>
                    {p.status === "removed" && <span className="badge bad" style={{ marginLeft: 8 }}>Removed</span>}
                    {!p.hasAccount && p.status !== "removed" && <span className="badge" style={{ marginLeft: 8 }}>No login</span>}
                  </td>
                  <td className="wrap-anywhere small">{p.email ?? "—"}</td>
                  <td>
                    <select aria-label={`${playerName(p)} roster role`} value={p.rosterRole} disabled={busy} onChange={(e) => void patch(p, { rosterRole: e.target.value }, "Roster role updated.")} style={{ minWidth: 100 }}>
                      <option value="core">Core</option>
                      <option value="sub">Sub</option>
                    </select>
                  </td>
                  <td>
                    <select aria-label={`${playerName(p)} access`} value={p.accessRole} disabled={busy || !p.hasAccount || p.id === me.id} onChange={(e) => void changeAccess(p, e.target.value as "admin" | "player")} style={{ minWidth: 110 }}>
                      <option value="player">Player</option>
                      <option value="admin">Admin</option>
                    </select>
                  </td>
                  <td>
                    <span className="row" style={{ flexWrap: "nowrap", justifyContent: "flex-end" }}>
                      <button className="btn btn-sm btn-ghost" onClick={() => setEditing(p)} aria-label={`Edit ${playerName(p)}`}>
                        <Icon name="edit" />
                      </button>
                      {p.id !== me.id && p.status === "approved" && p.hasAccount && (
                        <button className="btn btn-sm btn-danger" onClick={() => void remove(p, "remove")}>
                          Remove
                        </button>
                      )}
                      {p.id !== me.id && (
                        <button className="btn btn-sm btn-ghost" onClick={() => void remove(p, "delete")} aria-label={`Delete ${playerName(p)} permanently`}>
                          <Icon name="trash" />
                        </button>
                      )}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      {editing && <PlayerFormModal player={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

/* ---------------- Logged matches (edit / delete) ---------------- */

function Matches({ data, idx }: { data: TeamData; idx: Index }) {
  const tools = useMatchTools();
  return (
    <div className="card flush">
      {data.matches.length === 0 ? (
        <Empty icon="calendar" title="Nothing logged.">Scrims and gamedays you book will appear here for editing.</Empty>
      ) : (
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>Date</th>
                <th>Type</th>
                <th>Opponent</th>
                <th>Status</th>
                <th className="n">Score</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {data.matches.map((m) => {
                const s = summarizeMatch(mapsOf(idx, m));
                return (
                  <tr key={m.id}>
                    <td>{fmtShortDate(m.scheduledAt, m.timezone)}</td>
                    <td>{m.kind === "gameday" ? "Gameday" : "Scrim"}</td>
                    <td>
                      <Link className="row-link" to={`/match/${m.id}`}>
                        {matchTitle(idx, m)}
                      </Link>{" "}
                      <TierBadge tier={m.tier} />
                    </td>
                    <td>
                      <span className={`badge ${m.status === "cancelled" ? "bad" : m.status === "completed" ? "good" : ""}`}>{m.status}</span>
                    </td>
                    <td className="n">{s.result ? `${s.mapsWon}–${s.mapsLost}` : "—"}</td>
                    <td>
                      <span className="row" style={{ flexWrap: "nowrap", justifyContent: "flex-end" }}>
                        <button className="btn btn-sm" onClick={() => tools.openResults(m)}>
                          Results
                        </button>
                        <Link className="btn btn-sm" to={`/stats-entry?match=${m.id}`}>
                          Stats
                        </Link>
                        <button className="btn btn-sm btn-ghost" onClick={() => tools.openForm(m.kind, m)} aria-label="Edit match">
                          <Icon name="edit" />
                        </button>
                        <button className="btn btn-sm btn-ghost" onClick={() => void tools.remove(m)} aria-label="Delete match">
                          <Icon name="trash" />
                        </button>
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {tools.modals}
    </div>
  );
}

/* ---------------- Map pool ---------------- */

function MapItem({ map }: { map: MapRow }) {
  const { busy, run } = useAction();
  const confirm = useConfirm();
  const [name, setName] = useState(map.name);
  const patch = (body: Record<string, unknown>, msg: string) => run(() => api(`/api/admin/maps/${map.id}`, { method: "PATCH", body }), msg);
  const remove = async () => {
    if (await confirm({ title: `Delete ${map.name}?`, message: "Maps that have been played or booked can't be deleted. Disable them instead.", confirmLabel: "Delete", danger: true }))
      await run(() => api(`/api/admin/maps/${map.id}`, { method: "DELETE" }), "Map deleted.");
  };
  return (
    <div className="list-row">
      <label className="check" title="Active maps can be picked when booking">
        <input type="checkbox" checked={map.active} disabled={busy} onChange={(e) => void patch({ active: e.target.checked }, e.target.checked ? "Map enabled." : "Map disabled.")} aria-label={`${map.name} active`} />
      </label>
      <input type="text" className="grow" value={name} maxLength={60} aria-label="Map name" onChange={(e) => setName(e.target.value)} />
      {name.trim() !== map.name && (
        <button className="btn btn-sm btn-primary" disabled={busy || !name.trim()} onClick={() => void patch({ name }, "Map renamed.")}>
          Save
        </button>
      )}
      <button className="btn btn-sm btn-ghost" onClick={() => void remove()} aria-label={`Delete ${map.name}`}>
        <Icon name="trash" />
      </button>
    </div>
  );
}

function MapPool({ data }: { data: TeamData }) {
  const { busy, run } = useAction();
  const [name, setName] = useState("");
  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    if (await run(() => api("/api/admin/maps", { method: "POST", body: { name } }), "Map added.")) setName("");
  };
  const active = data.maps.filter((m) => m.active);
  const off = data.maps.filter((m) => !m.active);
  return (
    <div className="stack" style={{ gap: 20 }}>
      <form className="card row" onSubmit={add} style={{ flexWrap: "nowrap" }}>
        <input type="text" value={name} maxLength={60} placeholder="New map name" aria-label="New map name" onChange={(e) => setName(e.target.value)} />
        <button className="btn btn-primary" disabled={busy || !name.trim()}>
          Add map
        </button>
      </form>
      <div className="card">
        <div className="card-head">
          <span className="card-title">Active pool</span>
          <span className="badge good">{active.length}</span>
        </div>
        <p className="muted small" style={{ marginTop: 0 }}>Ubisoft rotates maps each season. Tick or untick to change what shows up when booking.</p>
        <div className="list">{active.map((m) => <MapItem key={m.id} map={m} />)}</div>
      </div>
      {off.length > 0 && (
        <div className="card">
          <div className="card-head">
            <span className="card-title">Out of rotation</span>
            <span className="badge">{off.length}</span>
          </div>
          <div className="list">{off.map((m) => <MapItem key={m.id} map={m} />)}</div>
        </div>
      )}
    </div>
  );
}

/* ---------------- Tier multipliers ---------------- */

const DEFAULT_TIERS: Record<string, number> = { S: 1.5, A: 1.3, B: 1.15, C: 1.0, D: 0.85, E: 0.7, F: 0.5 };

function Tiers({ data }: { data: TeamData }) {
  const { busy, run } = useAction();
  const [vals, setVals] = useState<Record<string, string>>(() => Object.fromEntries(TIERS.map((t) => [t, String(data.tiers[t] ?? DEFAULT_TIERS[t])])));
  const [error, setError] = useState<string | null>(null);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    for (const t of TIERS) {
      const n = Number(vals[t]);
      if (!Number.isFinite(n) || n < 0.01 || n > 10) return setError(`Tier ${t}: enter a number between 0.01 and 10.`);
    }
    await run(() => api("/api/admin/tiers", { method: "PUT", body: Object.fromEntries(TIERS.map((t) => [t, Number(vals[t])])) }), "Tier multipliers saved.");
  };

  return (
    <form className="card accent stack" onSubmit={save} style={{ gap: 16, maxWidth: 560 }}>
      <p className="muted" style={{ margin: 0 }}>
        Weighted Havoc Rating = Havoc Rating × the tier multiplier of the team you played. Changes re-weight all stats everywhere.
      </p>
      <div className="form-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(110px, 1fr))" }}>
        {TIERS.map((t) => (
          <label className="field" key={t}>
            <span>
              <TierBadge tier={t} />
            </span>
            <input type="number" step="0.05" min="0.01" max="10" value={vals[t]} onChange={(e) => setVals((v) => ({ ...v, [t]: e.target.value }))} aria-label={`Tier ${t} multiplier`} />
          </label>
        ))}
      </div>
      {error && <p className="field-error" role="alert" style={{ margin: 0 }}>{error}</p>}
      <div className="form-actions" style={{ marginTop: 0 }}>
        <button type="button" className="btn btn-ghost" onClick={() => setVals(Object.fromEntries(TIERS.map((t) => [t, String(DEFAULT_TIERS[t])])))}>
          Reset to defaults
        </button>
        <button className="btn btn-primary" disabled={busy}>
          {busy ? "Saving…" : "Save multipliers"}
        </button>
      </div>
    </form>
  );
}

/* ---------------- Settings ---------------- */

function SettingsTab({ data }: { data: TeamData }) {
  const { busy, run } = useAction();
  const [url, setUrl] = useState(data.settings.stratbook_url ?? "");
  const [tz, setTz] = useState(data.settings.team_timezone ?? "UTC");
  const zones = timeZones();
  const save = (e: React.FormEvent) => {
    e.preventDefault();
    void run(() => api("/api/admin/settings", { method: "PUT", body: { stratbook_url: url, team_timezone: tz } }), "Settings saved.");
  };
  return (
    <form className="card accent stack" onSubmit={save} style={{ gap: 16, maxWidth: 560 }}>
      <label className="field">
        <span>Stratbook link</span>
        <input type="url" value={url} placeholder="https://" onChange={(e) => setUrl(e.target.value)} />
        <span className="hint">Shown on the Stratbook page. Change it any time, no code needed.</span>
      </label>
      <label className="field">
        <span>Team timezone</span>
        <select value={tz} onChange={(e) => setTz(e.target.value)}>
          {zones.map((z) => (
            <option key={z} value={z}>
              {z}
            </option>
          ))}
        </select>
        <span className="hint">Default timezone when booking scrims.</span>
      </label>
      <div className="form-actions" style={{ marginTop: 0 }}>
        <button className="btn btn-primary" disabled={busy}>
          {busy ? "Saving…" : "Save settings"}
        </button>
      </div>
    </form>
  );
}

/* ---------------- Announcements ---------------- */

function AnnouncementModal({ item, onClose }: { item?: Announcement; onClose: () => void }) {
  const { busy, run } = useAction();
  const [title, setTitle] = useState(item?.title ?? "");
  const [body, setBody] = useState(item?.body ?? "");
  const [pinned, setPinned] = useState(item?.pinned ?? false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const ok = await run(() => api(item ? `/api/admin/announcements/${item.id}` : "/api/admin/announcements", { method: item ? "PATCH" : "POST", body: { title, body, pinned } }), item ? "Announcement updated." : "Announcement posted.");
    if (ok) onClose();
  };
  return (
    <Modal title={item ? "Edit announcement" : "New announcement"} onClose={onClose}>
      <form onSubmit={submit}>
        <div className="form-grid">
          <label className="field">
            <span>Title</span>
            <input type="text" value={title} maxLength={140} required onChange={(e) => setTitle(e.target.value)} />
          </label>
          <label className="field">
            <span>Message</span>
            <textarea value={body} maxLength={5000} onChange={(e) => setBody(e.target.value)} />
          </label>
          <label className="check">
            <input type="checkbox" checked={pinned} onChange={(e) => setPinned(e.target.checked)} />
            Pin to the top
          </label>
        </div>
        <div className="form-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button className="btn btn-primary" disabled={busy}>
            {busy ? "Saving…" : item ? "Save" : "Post"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function Announcements({ data }: { data: TeamData }) {
  const { run } = useAction();
  const confirm = useConfirm();
  const [editing, setEditing] = useState<Announcement | "new" | null>(null);
  const remove = async (a: Announcement) => {
    if (await confirm({ title: "Delete this announcement?", message: `"${a.title}" will be removed for everyone.`, confirmLabel: "Delete", danger: true }))
      await run(() => api(`/api/admin/announcements/${a.id}`, { method: "DELETE" }), "Announcement deleted.");
  };
  return (
    <div className="stack" style={{ gap: 14 }}>
      <div className="toolbar" style={{ marginBottom: 0 }}>
        <span className="spacer" />
        <button className="btn btn-primary" onClick={() => setEditing("new")}>
          <Icon name="plus" /> New announcement
        </button>
      </div>
      <div className="card">
        {data.announcements.length === 0 ? (
          <Empty icon="megaphone" title="Nothing to announce.">Post a message and it shows on every player's dashboard.</Empty>
        ) : (
          data.announcements.map((a) => (
            <article className="announce" key={a.id}>
              <div className="row between" style={{ flexWrap: "nowrap", alignItems: "flex-start" }}>
                <div style={{ minWidth: 0 }}>
                  <h4>
                    {a.pinned && <span className="badge accent">Pinned</span>}
                    {a.title}
                  </h4>
                  <p>{a.body}</p>
                  <span className="small dim">{fmtShortDate(a.createdAt)}</span>
                </div>
                <span className="row" style={{ flexWrap: "nowrap" }}>
                  <button className="btn btn-sm btn-ghost" onClick={() => setEditing(a)} aria-label="Edit announcement">
                    <Icon name="edit" />
                  </button>
                  <button className="btn btn-sm btn-ghost" onClick={() => void remove(a)} aria-label="Delete announcement">
                    <Icon name="trash" />
                  </button>
                </span>
              </div>
            </article>
          ))
        )}
      </div>
      {editing && <AnnouncementModal item={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

/* ---------------- CSV export ---------------- */

function Export({ data, idx }: { data: TeamData; idx: Index }) {
  const toast = useToast();
  const stamp = new Date().toISOString().slice(0, 10);

  const mapRows = (kind?: "scrim" | "gameday") => {
    const rows: (string | number | null)[][] = [
      ["Date", "Type", "Opponent", "Tier", "Status", "Competition", "Match type", "Map #", "Map", "Rounds won", "Rounds lost", "Result", "Attack won", "Attack lost", "Defense won", "Defense lost", "VOD", "Notes"],
    ];
    for (const m of [...data.matches].reverse()) {
      if (kind && m.kind !== kind) continue;
      const maps = mapsOf(idx, m);
      const base = [new Date(m.scheduledAt).toISOString(), m.kind, idx.opponentById.get(m.opponentId)?.name ?? "", m.tier, m.status, m.competition, m.matchType];
      if (!maps.length) rows.push([...base, "", "", "", "", "", "", "", "", "", m.vodUrl, m.notes]);
      for (const mm of maps)
        rows.push([...base, mm.position, idx.mapById.get(mm.mapId)?.name ?? "", mm.roundsWon, mm.roundsLost, mapResult(mm) ?? "", mm.atkWon, mm.atkLost, mm.defWon, mm.defLost, m.vodUrl, m.notes]);
    }
    return rows;
  };

  const statRows = () => {
    const rows: (string | number | null)[][] = [["Date", "Type", "Opponent", "Tier", "Tier multiplier", "Map", "Player", "Kills", "Deaths", "Assists", "Opening kills", "Opening deaths", "Operator", "Havoc Rating", "Weighted Havoc Rating"]];
    for (const s of data.stats) {
      const mm = idx.matchMapById.get(s.matchMapId);
      const m = mm && idx.matchById.get(mm.matchId);
      if (!mm || !m) continue;
      const mult = data.tiers[m.tier] ?? 1;
      const h = havocOf(s);
      rows.push([new Date(m.scheduledAt).toISOString(), m.kind, idx.opponentById.get(m.opponentId)?.name ?? "", m.tier, mult, idx.mapById.get(mm.mapId)?.name ?? "", playerName(idx.profileById.get(s.profileId)), s.kills, s.deaths, s.assists, s.openingKills, s.openingDeaths, s.operator, +h.toFixed(3), +(h * mult).toFixed(3)]);
    }
    return rows;
  };

  const boardRows = () => {
    const rows: (string | number | null)[][] = [["Player", "Maps", "Kills", "Deaths", "Assists", "K/D (raw)", "K/D (weighted)", "Havoc (raw)", "Havoc (weighted)"]];
    for (const r of board(data, idx, "all")) rows.push([playerName(r.profile), r.agg.raw.maps, r.agg.raw.kills, r.agg.raw.deaths, r.agg.raw.assists, num(r.agg.raw.kd, 3), num(r.agg.weighted.kd, 3), num(r.havoc.raw, 3), num(r.havoc.weighted, 3)]);
    return rows;
  };

  const go = (name: string, rows: (string | number | null)[][]) => {
    if (rows.length <= 1) return toast("Nothing to export yet.", true);
    downloadCsv(`team-havoc-${name}-${stamp}.csv`, rows);
  };

  const items: { label: string; hint: string; run: () => void }[] = [
    { label: "Scrim results", hint: "One row per map", run: () => go("scrims", mapRows("scrim")) },
    { label: "Gameday results", hint: "One row per map", run: () => go("gamedays", mapRows("gameday")) },
    { label: "Player stats", hint: "One row per player per map, with raw and weighted Havoc", run: () => go("player-stats", statRows()) },
    { label: "Leaderboard", hint: "Overall raw and tier-weighted totals", run: () => go("leaderboard", boardRows()) },
  ];

  return (
    <div className="grid grid-2">
      {items.map((i) => (
        <div className="card" key={i.label}>
          <div className="card-head">
            <span className="card-title">{i.label}</span>
          </div>
          <p className="muted small" style={{ marginTop: 0 }}>{i.hint}</p>
          <button className="btn" onClick={i.run}>
            <Icon name="download" /> Download CSV
          </button>
        </div>
      ))}
    </div>
  );
}

/* ---------------- Page ---------------- */

function Inner({ data, idx }: { data: TeamData; idx: Index }) {
  const [sp, setSp] = useSearchParams();
  const tab = (sp.get("tab") as Tab) || "approvals";
  const pending = data.profiles.filter((p) => p.status === "pending").length;
  const tabs: { id: Tab; label: string }[] = [
    { id: "approvals", label: pending ? `Approvals (${pending})` : "Approvals" },
    { id: "players", label: "Players" },
    { id: "matches", label: "Logged data" },
    { id: "maps", label: "Map pool" },
    { id: "tiers", label: "Tiers" },
    { id: "settings", label: "Settings" },
    { id: "announcements", label: "Announcements" },
    { id: "export", label: "Export" },
  ];
  return (
    <div className="page">
      <PageHead eyebrow="Admin" title="Command center" sub="Approve players, manage the pool and tune the weighting." />
      <div className="tabs" role="tablist" aria-label="Admin sections">
        {tabs.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => setSp({ tab: t.id })}>
            {t.label}
          </button>
        ))}
      </div>
      {tab === "approvals" && <Approvals data={data} />}
      {tab === "players" && <Players data={data} />}
      {tab === "matches" && <Matches data={data} idx={idx} />}
      {tab === "maps" && <MapPool data={data} />}
      {tab === "tiers" && <Tiers data={data} />}
      {tab === "settings" && <SettingsTab data={data} />}
      {tab === "announcements" && <Announcements data={data} />}
      {tab === "export" && <Export data={data} idx={idx} />}
    </div>
  );
}

export default function Admin() {
  return <DataGate>{(t) => <Inner {...t} />}</DataGate>;
}
