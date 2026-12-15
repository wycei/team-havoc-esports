import { Link, useNavigate, useParams } from "react-router-dom";
import { Availability, MapPills, MapResults, MatchScore, RsvpBar, useMatchTools, WhenBlock } from "../components/match";
import { DataGate, Empty, PageHead, Pair, TierBadge } from "../components/ui";
import { Icon } from "../components/Icon";
import { useMe } from "../lib/auth";
import { num } from "../lib/format";
import { havocOf, isUpcoming, mapsOf } from "../lib/rating";
import { isPlayed, matchTitle, playerName, type Index } from "../lib/stats";
import type { TeamData } from "../lib/types";

function Inner({ data, idx }: { data: TeamData; idx: Index }) {
  const { id } = useParams();
  const nav = useNavigate();
  const me = useMe();
  const tools = useMatchTools();
  const isAdmin = me.accessRole === "admin";
  const match = idx.matchById.get(Number(id));

  if (!match) {
    return (
      <div className="page">
        <Empty icon="swords" title="Match not found." action={<Link className="btn" to="/results">Back to results</Link>}>
          It may have been deleted.
        </Empty>
      </div>
    );
  }

  const maps = mapsOf(idx, match);
  const mult = data.tiers[match.tier] ?? 1;
  const showRsvp = isUpcoming(match) || (match.status === "scheduled" && !maps.some(isPlayed));

  return (
    <div className="page">
      <PageHead
        eyebrow={
          <Link to={match.kind === "gameday" ? "/gamedays" : "/results"} className="row-link">
            ← {match.kind === "gameday" ? "Gamedays" : "Scrim results"}
          </Link>
        }
        title={
          <span className="row" style={{ gap: 14 }}>
            {matchTitle(idx, match)} <TierBadge tier={match.tier} mult={mult} />
          </span>
        }
        sub={match.competition ? `${match.competition}${match.matchType ? ` · ${match.matchType}` : ""}` : match.kind === "gameday" ? "Gameday" : "Scrim"}
        actions={
          <>
            <MatchScore match={match} />
            {match.status === "cancelled" && <span className="badge bad">Cancelled</span>}
            {isAdmin && (
              <>
                <button className="btn btn-sm" onClick={() => tools.openResults(match)}>
                  Edit results
                </button>
                <Link className="btn btn-sm" to={`/stats-entry?match=${match.id}`}>
                  Enter stats
                </Link>
                <button className="btn btn-sm btn-ghost" onClick={() => tools.openForm(match.kind, match)}>
                  <Icon name="edit" /> Edit
                </button>
                <button
                  className="btn btn-sm btn-ghost"
                  onClick={async () => {
                    if (await tools.remove(match)) nav(match.kind === "gameday" ? "/gamedays" : "/results");
                  }}
                >
                  <Icon name="trash" /> Delete
                </button>
              </>
            )}
          </>
        }
      />

      <div className="stagger">
        <section className="card accent">
          <div className="stack" style={{ gap: 12 }}>
            <WhenBlock match={match} />
            <MapPills match={match} />
            {match.notes && <p className="muted wrap-anywhere" style={{ margin: 0 }}>{match.notes}</p>}
            {match.vodUrl && (
              <div>
                <a className="btn btn-sm" href={match.vodUrl} target="_blank" rel="noopener noreferrer">
                  Watch VOD <Icon name="external" />
                </a>
              </div>
            )}
          </div>
        </section>

        {showRsvp && match.status !== "cancelled" && (
          <section className="card section">
            <div className="card-head">
              <span className="card-title">Availability</span>
              <RsvpBar match={match} />
            </div>
            <Availability match={match} />
          </section>
        )}

        <section className="card section">
          <div className="card-head">
            <span className="card-title">Map results</span>
          </div>
          <MapResults match={match} />
        </section>

        {maps.map((mm) => {
          const rows = [...(idx.statsByMatchMap.get(mm.id) ?? [])].sort((a, b) => havocOf(b) - havocOf(a));
          return (
            <section className="card flush section" key={mm.id}>
              <div className="card-head" style={{ padding: "16px 18px 0" }}>
                <span className="card-title">
                  Map {mm.position} · {idx.mapById.get(mm.mapId)?.name ?? "Unknown map"}
                </span>
                <span className="small dim">Weighted Havoc = Havoc × {mult} (tier {match.tier})</span>
              </div>
              {rows.length === 0 ? (
                <div style={{ padding: 18 }}>
                  <p className="muted small" style={{ margin: 0 }}>
                    No player stats entered yet.{" "}
                    {isAdmin && <Link to={`/stats-entry?match=${match.id}&map=${mm.id}`}>Enter them now.</Link>}
                  </p>
                </div>
              ) : (
                <div className="table-wrap">
                  <table className="data">
                    <thead>
                      <tr>
                        <th>Player</th>
                        <th className="n">K</th>
                        <th className="n">D</th>
                        <th className="n">A</th>
                        <th className="n">K/D</th>
                        <th className="n">Havoc (raw / wtd)</th>
                        <th>Operator</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((s) => {
                        const r = havocOf(s);
                        const p = idx.profileById.get(s.profileId);
                        return (
                          <tr key={s.id}>
                            <td>
                              {p ? (
                                <Link className="row-link" to={`/roster/${p.id}`}>
                                  {playerName(p)}
                                </Link>
                              ) : (
                                "Unknown player"
                              )}
                            </td>
                            <td className="n">{s.kills}</td>
                            <td className="n">{s.deaths}</td>
                            <td className="n">{s.assists}</td>
                            <td className="n">{num(s.deaths ? s.kills / s.deaths : s.kills)}</td>
                            <td className="n">
                              <Pair raw={num(r)} weighted={num(r * mult)} />
                            </td>
                            <td>{s.operator || "—"}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          );
        })}
      </div>
      {tools.modals}
    </div>
  );
}

export default function MatchDetail() {
  return <DataGate>{(t) => <Inner {...t} />}</DataGate>;
}
