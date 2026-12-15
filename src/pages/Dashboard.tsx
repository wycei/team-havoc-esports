import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { MapPills, MatchScore, RsvpBar, WhenBlock } from "../components/match";
import { DataGate, Empty, PageHead, Pair, TierBadge } from "../components/ui";
import { Icon } from "../components/Icon";
import { useMe } from "../lib/auth";
import { fmtShortDate, pct } from "../lib/format";
import { isUpcoming } from "../lib/rating";
import { summarizeMatch, teamSummary, matchTitle, type Index } from "../lib/stats";
import type { TeamData } from "../lib/types";

function Countdown({ to }: { to: string }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);
  const ms = Math.max(0, +new Date(to) - now);
  const d = Math.floor(ms / 86_400_000);
  const h = Math.floor((ms % 86_400_000) / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  return (
    <div className="countdown" aria-label={`Starts in ${d} days, ${h} hours, ${m} minutes`}>
      <div>
        <b>{d}</b>
        <span>days</span>
      </div>
      <div>
        <b>{h}</b>
        <span>hrs</span>
      </div>
      <div>
        <b>{m}</b>
        <span>min</span>
      </div>
    </div>
  );
}

function Inner({ data, idx }: { data: TeamData; idx: Index }) {
  const me = useMe();
  const isAdmin = me.accessRole === "admin";
  const next = data.matches.filter((m) => isUpcoming(m)).sort((a, b) => +new Date(a.scheduledAt) - +new Date(b.scheduledAt))[0];
  const all = teamSummary(data, idx, "all");
  const recent = data.matches
    .filter((m) => m.status !== "cancelled" && summarizeMatch(idx.mapsByMatch.get(m.id) ?? []).result)
    .slice(0, 5);
  const awaiting = data.matches.filter((m) => m.status === "scheduled" && +new Date(m.scheduledAt) < Date.now()).length;
  const name = me.ign || me.displayName;

  return (
    <div className="page">
      <PageHead eyebrow="Ops Hub" title={`Welcome, ${name}`} sub="Everything Team Havoc, in one place." />

      {isAdmin && awaiting > 0 && (
        <div className="notice" style={{ marginBottom: 16 }}>
          {awaiting} finished match{awaiting === 1 ? " has" : "es have"} no result logged yet. <Link to="/results">Log results</Link>
        </div>
      )}

      <div className="stagger">
        <section className="card accent hero" aria-label="Next match">
          {next ? (
            <div className="stack" style={{ gap: 14 }}>
              <div className="row">
                <span className="eyebrow">Next {next.kind === "gameday" ? "gameday" : "scrim"}</span>
                <TierBadge tier={next.tier} mult={data.tiers[next.tier]} />
              </div>
              <div className="big">{matchTitle(idx, next)}</div>
              <div className="row" style={{ gap: 20 }}>
                <WhenBlock match={next} />
                <MapPills match={next} />
              </div>
              <Countdown to={next.scheduledAt} />
              <div className="row between">
                <RsvpBar match={next} />
                <Link className="btn btn-sm" to={`/match/${next.id}`}>
                  Details <Icon name="right" />
                </Link>
              </div>
            </div>
          ) : (
            <Empty icon="calendar" title="No scrims booked. Quiet before the storm.">
              {isAdmin ? "Book one from Scrim Booking." : "The Admin will post the next one here."}
            </Empty>
          )}
        </section>

        <section className="grid grid-kpi section" aria-label="Team stats">
          <div className="card kpi">
            <span className="kpi-label">Win rate</span>
            <span className="kpi-value">{pct(all.winRate)}</span>
            <span className="kpi-sub">
              <Pair raw={pct(all.winRate)} weighted={pct(all.wWinRate)} /> <span className="pair-tag">raw / tier-weighted</span>
            </span>
          </div>
          <div className="card kpi">
            <span className="kpi-label">Round win rate</span>
            <span className="kpi-value">{pct(all.roundWinRate)}</span>
            <span className="kpi-sub">
              <Pair raw={pct(all.roundWinRate)} weighted={pct(all.wRoundWinRate)} /> <span className="pair-tag">raw / tier-weighted</span>
            </span>
          </div>
          <div className="card kpi">
            <span className="kpi-label">Record</span>
            <span className="kpi-value">
              {all.wins}–{all.losses}
              {all.draws ? `–${all.draws}` : ""}
            </span>
            <span className="kpi-sub">Wins–losses</span>
          </div>
          <div className="card kpi">
            <span className="kpi-label">Matches played</span>
            <span className="kpi-value">{all.matchesPlayed}</span>
            <span className="kpi-sub">
              {all.roundsWon}–{all.roundsLost} rounds
            </span>
          </div>
        </section>

        <section className="grid grid-2 section">
          <div className="card">
            <div className="card-head">
              <span className="card-title">Last 5 results</span>
              <Link className="card-link" to="/results">
                All results
              </Link>
            </div>
            {recent.length === 0 ? (
              <Empty icon="swords" title="No results yet.">
                Results land here once the first scrim is logged.
              </Empty>
            ) : (
              <div className="list">
                {recent.map((m) => (
                  <Link key={m.id} to={`/match/${m.id}`} className="list-row row-link">
                    <MatchScore match={m} />
                    <div className="grow">
                      <div className="truncate">{matchTitle(idx, m)}</div>
                      <div className="small dim">
                        {fmtShortDate(m.scheduledAt, m.timezone)} · {m.kind === "gameday" ? "Gameday" : "Scrim"}
                      </div>
                    </div>
                    <TierBadge tier={m.tier} />
                  </Link>
                ))}
              </div>
            )}
          </div>

          <div className="card">
            <div className="card-head">
              <span className="card-title">Announcements</span>
              {isAdmin && (
                <Link className="card-link" to="/admin">
                  Manage
                </Link>
              )}
            </div>
            {data.announcements.length === 0 ? (
              <Empty icon="megaphone" title="Nothing to announce.">
                No announcements. Stay sharp.
              </Empty>
            ) : (
              <div>
                {data.announcements.slice(0, 5).map((a) => (
                  <article className="announce" key={a.id}>
                    <h4>
                      {a.pinned && <span className="badge accent">Pinned</span>}
                      {a.title}
                    </h4>
                    <p>{a.body}</p>
                    <span className="small dim">{fmtShortDate(a.createdAt)}</span>
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

export default function Dashboard() {
  return <DataGate>{(t) => <Inner {...t} />}</DataGate>;
}
