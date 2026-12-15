import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { DataGate, Empty, PageHead, Pair, ScopeToggle, Seg } from "../components/ui";
import { num } from "../lib/format";
import { board } from "../lib/rating";
import { playerName, type Index } from "../lib/stats";
import type { Scope, TeamData } from "../lib/types";

type Sort = "wHavoc" | "rHavoc" | "wKd" | "kills";

function Inner({ data, idx }: { data: TeamData; idx: Index }) {
  const [scope, setScope] = useState<Scope>("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [sort, setSort] = useState<Sort>("wHavoc");

  const rows = useMemo(() => {
    const list = board(data, idx, scope, { from: from || undefined, to: to || undefined });
    const val = (r: (typeof list)[number]) =>
      sort === "wHavoc" ? r.havoc.weighted ?? -1 : sort === "rHavoc" ? r.havoc.raw ?? -1 : sort === "wKd" ? r.agg.weighted.kd ?? -1 : r.agg.raw.kills;
    return list.sort((a, b) => val(b) - val(a));
  }, [data, idx, scope, from, to, sort]);

  return (
    <div className="page">
      <PageHead eyebrow="Intel" title="Leaderboard" sub="Havoc Rating = (Kills + 0.5 × Assists) ÷ Deaths. Weighted rating scales each map by the opponent's tier." />
      <div className="toolbar">
        <ScopeToggle value={scope} onChange={setScope} />
        <label className="field" style={{ width: 160 }}>
          <span>From</span>
          <input type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label className="field" style={{ width: 160 }}>
          <span>To</span>
          <input type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} />
        </label>
        {(from || to) && (
          <button className="btn btn-sm btn-ghost" style={{ alignSelf: "flex-end" }} onClick={() => { setFrom(""); setTo(""); }}>
            Clear dates
          </button>
        )}
        <span className="spacer" />
        <Seg
          label="Sort by"
          value={sort}
          onChange={setSort}
          options={[
            { value: "wHavoc", label: "Wtd Havoc" },
            { value: "rHavoc", label: "Raw Havoc" },
            { value: "wKd", label: "Wtd K/D" },
            { value: "kills", label: "Kills" },
          ]}
        />
      </div>

      {rows.length === 0 ? (
        <Empty icon="chart" title="No stats in this range.">
          Enter player stats for a map, or widen the filters.
        </Empty>
      ) : (
        <div className="card flush">
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Player</th>
                  <th className="n">Maps</th>
                  <th className="n">K</th>
                  <th className="n">D</th>
                  <th className="n">A</th>
                  <th className="n">K/D</th>
                  <th className="n">Havoc</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={r.profile.id} className={i === 0 ? "rank-1" : ""}>
                    <td className="mono">{i + 1}</td>
                    <td>
                      <Link className="row-link" to={`/roster/${r.profile.id}`}>
                        {playerName(r.profile)}
                      </Link>
                      {r.profile.rosterRole === "sub" && <span className="small dim"> · sub</span>}
                    </td>
                    <td className="n">{r.agg.raw.maps}</td>
                    <td className="n">
                      <Pair raw={String(r.agg.raw.kills)} weighted={r.agg.weighted.kills.toFixed(1)} />
                    </td>
                    <td className="n">
                      <Pair raw={String(r.agg.raw.deaths)} weighted={r.agg.weighted.deaths.toFixed(1)} />
                    </td>
                    <td className="n">
                      <Pair raw={String(r.agg.raw.assists)} weighted={r.agg.weighted.assists.toFixed(1)} />
                    </td>
                    <td className="n">
                      <Pair raw={num(r.agg.raw.kd)} weighted={num(r.agg.weighted.kd)} />
                    </td>
                    <td className="n">
                      <Pair raw={num(r.havoc.raw)} weighted={num(r.havoc.weighted)} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="small dim" style={{ padding: "0 14px 14px", margin: 0 }}>
            Each cell shows raw / tier-weighted.
          </p>
        </div>
      )}
    </div>
  );
}

export default function Leaderboard() {
  return <DataGate>{(t) => <Inner {...t} />}</DataGate>;
}
