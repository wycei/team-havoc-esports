import { useState } from "react";
import { PairBars } from "../components/charts";
import { DataGate, Empty, PageHead, Pair, RawWtdLegend, ScopeToggle } from "../components/ui";
import { pct, signed } from "../lib/format";
import { mapAnalytics, rankMaps, type Index } from "../lib/stats";
import type { Scope, TeamData } from "../lib/types";

function Inner({ data, idx }: { data: TeamData; idx: Index }) {
  const [scope, setScope] = useState<Scope>("all");
  const list = mapAnalytics(data, idx, scope);
  const ranked = rankMaps(list);
  const best = ranked[0];
  const worst = ranked.length > 1 ? ranked[ranked.length - 1] : undefined;

  return (
    <div className="page">
      <PageHead eyebrow="Intel" title="Map Analytics" sub="Win rates by map and side, raw and tier-weighted." actions={<ScopeToggle value={scope} onChange={setScope} />} />
      {list.length === 0 ? (
        <Empty icon="map" title="No maps played yet.">
          Map stats fill in as results are logged.
        </Empty>
      ) : (
        <div className="stagger">
          <section className="grid grid-2">
            <div className="card kpi accent">
              <span className="kpi-label">Best map</span>
              <span className="kpi-value">{best.name}</span>
              <span className="kpi-sub">
                {pct(best.wWinRate)} weighted win rate · {best.played} played · {signed(best.roundDiff)} rounds
              </span>
            </div>
            <div className="card kpi">
              <span className="kpi-label">Worst map</span>
              <span className="kpi-value">{worst ? worst.name : "—"}</span>
              <span className="kpi-sub">
                {worst ? `${pct(worst.wWinRate)} weighted win rate · ${worst.played} played · ${signed(worst.roundDiff)} rounds` : "Play more than one map to compare."}
              </span>
            </div>
          </section>

          <section className="grid grid-3 section">
            {[
              { title: "Win rate", rows: ranked.map((m) => ({ label: m.name, raw: m.winRate, wtd: m.wWinRate, note: `${m.played} played` })) },
              { title: "Attack rounds", rows: ranked.filter((m) => m.atkRate !== null).map((m) => ({ label: m.name, raw: m.atkRate, wtd: m.wAtkRate })) },
              { title: "Defense rounds", rows: ranked.filter((m) => m.defRate !== null).map((m) => ({ label: m.name, raw: m.defRate, wtd: m.wDefRate })) },
            ].map((c) => (
              <div className="card" key={c.title}>
                <div className="card-head">
                  <span className="card-title">{c.title}</span>
                </div>
                {c.rows.length ? <PairBars rows={c.rows} /> : <p className="muted small">No attack/defense splits recorded.</p>}
              </div>
            ))}
          </section>
          <div style={{ marginTop: 10 }}>
            <RawWtdLegend />
          </div>

          <section className="card flush section">
            <div className="table-wrap">
              <table className="data">
                <thead>
                  <tr>
                    <th>Map</th>
                    <th className="n">Played</th>
                    <th className="n">W–L</th>
                    <th className="n">Win %</th>
                    <th className="n">Round diff</th>
                    <th className="n">Attack %</th>
                    <th className="n">Defense %</th>
                  </tr>
                </thead>
                <tbody>
                  {ranked.map((m) => (
                    <tr key={m.mapId}>
                      <td style={{ fontWeight: 600 }}>{m.name}</td>
                      <td className="n">{m.played}</td>
                      <td className="n">
                        {m.wins}–{m.losses}
                        {m.draws ? `–${m.draws}` : ""}
                      </td>
                      <td className="n">
                        <Pair raw={pct(m.winRate)} weighted={pct(m.wWinRate)} />
                      </td>
                      <td className="n">{signed(m.roundDiff)}</td>
                      <td className="n">
                        <Pair raw={pct(m.atkRate)} weighted={pct(m.wAtkRate)} />
                      </td>
                      <td className="n">
                        <Pair raw={pct(m.defRate)} weighted={pct(m.wDefRate)} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="small dim" style={{ padding: "0 14px 14px", margin: 0 }}>
              Cells show raw / tier-weighted. Maps are ranked by weighted win rate, then round differential.
            </p>
          </section>
        </div>
      )}
    </div>
  );
}

export default function MapAnalytics() {
  return <DataGate>{(t) => <Inner {...t} />}</DataGate>;
}
