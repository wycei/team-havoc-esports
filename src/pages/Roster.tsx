import { useState } from "react";
import { Link } from "react-router-dom";
import { Icon } from "../components/Icon";
import { PlayerFormModal } from "../components/player";
import { DataGate, Empty, Initials, PageHead, Pair, useAction } from "../components/ui";
import { api } from "../lib/api";
import { useMe } from "../lib/auth";
import { num } from "../lib/format";
import { havocAgg, rosterSort, rowsFor } from "../lib/rating";
import { aggregate, playerName, type Index } from "../lib/stats";
import type { Profile, TeamData } from "../lib/types";

function Inner({ data, idx }: { data: TeamData; idx: Index }) {
  const me = useMe();
  const isAdmin = me.accessRole === "admin";
  const { busy, run } = useAction();
  const [editing, setEditing] = useState<Profile | "new" | null>(null);
  const players = rosterSort(data.profiles.filter((p) => p.status === "approved"));
  const pending = data.profiles.filter((p) => p.status === "pending").length;

  const toggle = (p: Profile) =>
    run(
      () => api(`/api/admin/players/${p.id}`, { method: "PATCH", body: { rosterRole: p.rosterRole === "core" ? "sub" : "core" } }),
      `${playerName(p)} is now ${p.rosterRole === "core" ? "a Sub" : "Core"}.`,
    );

  const card = (p: Profile) => {
    const rows = rowsFor(data, idx, "all", {}, p.id);
    const agg = aggregate(data, idx, rows);
    const hv = havocAgg(data, idx, rows);
    return (
      <div className="card" key={p.id}>
        <div className="row between" style={{ flexWrap: "nowrap", alignItems: "flex-start" }}>
          <Link to={`/roster/${p.id}`} className="row row-link" style={{ flexWrap: "nowrap", minWidth: 0 }}>
            <Initials name={playerName(p)} lg />
            <span style={{ minWidth: 0 }}>
              <div className="truncate" style={{ fontSize: "1.1rem" }}>
                {playerName(p)}
              </div>
              {p.ign && p.displayName !== p.ign && <div className="small dim truncate">{p.displayName}</div>}
            </span>
          </Link>
          <span className="row" style={{ gap: 6, flexWrap: "nowrap" }}>
            {p.accessRole === "admin" && <span className="badge accent">Admin</span>}
            <span className={`badge ${p.rosterRole === "core" ? "good" : ""}`}>{p.rosterRole === "core" ? "Core" : "Sub"}</span>
          </span>
        </div>
        <dl className="kv" style={{ marginTop: 14 }}>
          <dt>Maps</dt>
          <dd className="mono">{agg.raw.maps}</dd>
          <dt>K/D</dt>
          <dd>
            <Pair raw={num(agg.raw.kd)} weighted={num(agg.weighted.kd)} />
          </dd>
          <dt>Havoc</dt>
          <dd>
            <Pair raw={num(hv.raw)} weighted={num(hv.weighted)} />
          </dd>
        </dl>
        {isAdmin && (
          <div className="row" style={{ marginTop: 14 }}>
            <button className="btn btn-sm" disabled={busy} onClick={() => void toggle(p)}>
              Make {p.rosterRole === "core" ? "Sub" : "Core"}
            </button>
            <button className="btn btn-sm btn-ghost" onClick={() => setEditing(p)}>
              <Icon name="edit" /> Edit
            </button>
          </div>
        )}
      </div>
    );
  };

  const core = players.filter((p) => p.rosterRole === "core");
  const subs = players.filter((p) => p.rosterRole === "sub");

  return (
    <div className="page">
      <PageHead
        eyebrow="Team"
        title="Roster"
        sub="Raw and tier-weighted stats, side by side."
        actions={
          isAdmin && (
            <>
              {pending > 0 && (
                <Link className="btn btn-sm" to="/admin">
                  {pending} awaiting clearance
                </Link>
              )}
              <button className="btn btn-primary" onClick={() => setEditing("new")}>
                <Icon name="plus" /> Add player
              </button>
            </>
          )
        }
      />
      {players.length === 0 ? (
        <Empty icon="users" title="No operators on the roster.">
          {isAdmin ? "Add your first player, or approve sign-ups in Admin." : "The Admin will add players soon."}
        </Empty>
      ) : (
        <>
          <div className="section-head">
            <span className="eyebrow">Core · {core.length}</span>
          </div>
          <div className="grid grid-3">{core.map(card)}</div>
          {subs.length > 0 && (
            <>
              <div className="section-head section">
                <span className="eyebrow">Subs · {subs.length}</span>
              </div>
              <div className="grid grid-3">{subs.map(card)}</div>
            </>
          )}
        </>
      )}
      {editing && <PlayerFormModal player={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

export default function Roster() {
  return <DataGate>{(t) => <Inner {...t} />}</DataGate>;
}
