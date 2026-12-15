import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { LineChart } from "../components/charts";
import { PlayerFormModal } from "../components/player";
import { DataGate, Empty, Initials, PageHead, Pair, RawWtdLegend, ScopeToggle, TierBadge } from "../components/ui";
import { Icon } from "../components/Icon";
import { useMe } from "../lib/auth";
import { fmtShortDate, num } from "../lib/format";
import { havocAgg, havocByMap, havocByMatch, havocOf, rowsFor } from "../lib/rating";
import { aggregate, mapResult, operatorUsage, playerName, playerTimeline, type Index } from "../lib/stats";
import type { Scope, TeamData } from "../lib/types";

const RAW = "#338ced";
const WTD = "#e76624";

function Inner({ data, idx }: { data: TeamData; idx: Index }) {
  const { id } = useParams();
  const me = useMe();
  const [scope, setScope] = useState<Scope>("all");
  const [editing, setEditing] = useState(false);
  const profile = idx.profileById.get(Number(id));

  if (!profile) {
    return (
      <div className="page">
        <Empty icon="user" title="Operator not found." action={<Link className="btn" to="/roster">Back to roster</Link>}>
          This player may have been deleted.
        </Empty>
      </div>
    );
  }

  const rows = rowsFor(data, idx, scope, {}, profile.id);
  const agg = aggregate(data, idx, rows);
  const hv = havocAgg(data, idx, rows);
  const byMatch = havocByMatch(data, idx, rows);
  const timeline = playerTimeline(data, idx, rows);
  const ops = operatorUsage(rows).slice(0, 6);
  const maps = havocByMap(data, idx, rows).sort((a, b) => (b.havoc.weighted ?? -1) - (a.havoc.weighted ?? -1));
  let wins = 0;
  for (const s of rows) if (mapResult(idx.matchMapById.get(s.matchMapId)!) === "W") wins++;
  const recent = [...rows]
    .map((s) => {
      const mm = idx.matchMapById.get(s.matchMapId)!;
      const m = idx.matchById.get(mm.matchId)!;
      return { s, mm, m };
    })
    .filter((r) => r.m)
    .sort((a, b) => +new Date(b.m.scheduledAt) - +new Date(a.m.scheduledAt) || b.mm.position - a.mm.position)
    .slice(0, 12);
  const name = playerName(profile);
  const isAdmin = me.accessRole === "admin";

  return (
    <div className="page">
      <PageHead
        eyebrow={
          <Link to="/roster" className="row-link">
            ← Roster
          </Link>
        }
        title={
          <span className="row" style={{ gap: 14 }}>
            <Initials name={name} lg /> {name}
          </span>
        }
        sub={`${profile.rosterRole === "core" ? "Core" : "Sub"}${profile.displayName && profile.displayName !== name ? ` · ${profile.displayName}` : ""}`}
        actions={
          <>
            <ScopeToggle value={scope} onChange={setScope} />
            {isAdmin && (
              <button className="btn btn-sm" onClick={() => setEditing(true)}>
                <Icon name="edit" /> Edit
              </button>
            )}
          </>
        }
      />

      {rows.length === 0 ? (
        <Empty icon="chart" title="No stats yet.">
          Stats appear here once the Admin enters them for a map.
        </Empty>
      ) : (
        <div className="stagger">
          <section className="grid grid-kpi" aria-label="Player stats">
            <div className="card kpi">
              <span className="kpi-label">Havoc Rating</span>
              <span className="kpi-value">{num(hv.weighted)}</span>
              <span className="kpi-sub">
                <Pair raw={num(hv.raw)} weighted={num(hv.weighted)} /> <span className="pair-tag">raw / weighted</span>
              </span>
            </div>
            <div className="card kpi">
              <span className="kpi-label">K/D</span>
              <span className="kpi-value">{num(agg.raw.kd)}</span>
              <span className="kpi-sub">
                <Pair raw={num(agg.raw.kd)} weighted={num(agg.weighted.kd)} /> <span className="pair-tag">raw / weighted</span>
              </span>
            </div>
            <div className="card kpi">
              <span className="kpi-label">K · D · A</span>
              <span className="kpi-value" style={{ fontSize: "2rem" }}>
                {agg.raw.kills}·{agg.raw.deaths}·{agg.raw.assists}
              </span>
              <span className="kpi-sub">
                Weighted {agg.weighted.kills.toFixed(1)}·{agg.weighted.deaths.toFixed(1)}·{agg.weighted.assists.toFixed(1)}
              </span>
            </div>
            <div className="card kpi">
              <span className="kpi-label">Maps played</span>
              <span className="kpi-value">{agg.raw.maps}</span>
              <span className="kpi-sub">
                {wins} won · {agg.raw.maps - wins} not won
              </span>
            </div>
          </section>

          <section className="grid grid-2 section">
            <div className="card">
              <div className="card-head">
                <span className="card-title">Havoc Rating by match</span>
                <RawWtdLegend />
              </div>
              <LineChart
                ariaLabel="Havoc Rating by match, raw and tier-weighted"
                labels={byMatch.map((b) => fmtShortDate(b.match.scheduledAt, b.match.timezone))}
                series={[
                  { name: "Raw", color: RAW, values: byMatch.map((b) => b.havoc.raw) },
                  { name: "Tier-weighted", color: WTD, values: byMatch.map((b) => b.havoc.weighted) },
                ]}
                reference={1}
              />
            </div>
            <div className="card">
              <div className="card-head">
                <span className="card-title">Cumulative K/D</span>
                <RawWtdLegend />
              </div>
              <LineChart
                ariaLabel="Cumulative K/D, raw and tier-weighted"
                labels={timeline.map((t) => fmtShortDate(t.date, t.match.timezone))}
                series={[
                  { name: "Raw", color: RAW, values: timeline.map((t) => t.cumKd) },
                  { name: "Tier-weighted", color: WTD, values: timeline.map((t) => t.cumWKd) },
                ]}
                reference={1}
              />
            </div>
          </section>

          <section className="grid grid-2 section">
            <div className="card">
              <div className="card-head">
                <span className="card-title">Most-played operators</span>
              </div>
              {ops.length === 0 ? (
                <p className="muted small">No operators logged. They're optional when entering stats.</p>
              ) : (
                <div className="list">
                  {ops.map((o) => (
                    <div className="list-row" key={o.op}>
                      <span className="grow">{o.op}</span>
                      <span className="mono small dim">{o.maps} maps</span>
                      <span className="mono small">{o.d ? (o.k / o.d).toFixed(2) : o.k.toFixed(2)} K/D</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="card">
              <div className="card-head">
                <span className="card-title">Best and worst maps</span>
                <span className="pair-tag">by weighted Havoc</span>
              </div>
              <div className="list">
                {maps.map((m, i) => (
                  <div className="list-row" key={m.mapId}>
                    <span className="grow">
                      {m.name}
                      {maps.length > 1 && i === 0 && <span className="badge good" style={{ marginLeft: 8 }}>Best</span>}
                      {maps.length > 1 && i === maps.length - 1 && <span className="badge bad" style={{ marginLeft: 8 }}>Worst</span>}
                    </span>
                    <span className="mono small dim">{m.played}×</span>
                    <Pair raw={num(m.havoc.raw)} weighted={num(m.havoc.weighted)} />
                  </div>
                ))}
              </div>
            </div>
          </section>

          <section className="card flush section">
            <div className="card-head" style={{ padding: "16px 18px 0" }}>
              <span className="card-title">Recent maps</span>
            </div>
            <div className="table-wrap">
              <table className="data">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Opponent</th>
                    <th>Map</th>
                    <th className="n">K</th>
                    <th className="n">D</th>
                    <th className="n">A</th>
                    <th className="n">Havoc (raw / wtd)</th>
                    <th>Operator</th>
                  </tr>
                </thead>
                <tbody>
                  {recent.map(({ s, mm, m }) => {
                    const r = havocOf(s);
                    return (
                      <tr key={s.id}>
                        <td>{fmtShortDate(m.scheduledAt, m.timezone)}</td>
                        <td>
                          <Link className="row-link" to={`/match/${m.id}`}>
                            {idx.opponentById.get(m.opponentId)?.name ?? "Unknown"}
                          </Link>{" "}
                          <TierBadge tier={m.tier} />
                        </td>
                        <td>{idx.mapById.get(mm.mapId)?.name}</td>
                        <td className="n">{s.kills}</td>
                        <td className="n">{s.deaths}</td>
                        <td className="n">{s.assists}</td>
                        <td className="n">
                          <Pair raw={num(r)} weighted={num(r * (data.tiers[m.tier] ?? 1))} />
                        </td>
                        <td>{s.operator || "—"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
      {editing && <PlayerFormModal player={profile} onClose={() => setEditing(false)} />}
    </div>
  );
}

export default function Player() {
  return <DataGate>{(t) => <Inner {...t} />}</DataGate>;
}
