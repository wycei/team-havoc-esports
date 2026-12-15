import { BookingCard, ResultCard } from "../components/cards";
import { Icon } from "../components/Icon";
import { useMatchTools } from "../components/match";
import { DataGate, Empty, PageHead, Pair } from "../components/ui";
import { useMe } from "../lib/auth";
import { pct } from "../lib/format";
import { isUpcoming } from "../lib/rating";
import { summarizeMatch, teamSummary, type Index } from "../lib/stats";
import type { Kind, TeamData } from "../lib/types";

function Inner({ data, idx, kind }: { data: TeamData; idx: Index; kind: Kind }) {
  const me = useMe();
  const isAdmin = me.accessRole === "admin";
  const tools = useMatchTools();
  const label = kind === "gameday" ? "Gameday" : "Scrim";
  const list = data.matches.filter((m) => m.kind === kind && m.status !== "cancelled");
  const played = list.filter((m) => summarizeMatch(idx.mapsByMatch.get(m.id) ?? []).result);
  const awaiting = list.filter((m) => !played.includes(m) && !isUpcoming(m));
  const upcoming = list.filter((m) => isUpcoming(m)).sort((a, b) => +new Date(a.scheduledAt) - +new Date(b.scheduledAt));
  const sum = teamSummary(data, idx, kind);

  return (
    <div className="page">
      <PageHead
        eyebrow="Team"
        title={`${label} Results`}
        sub={kind === "gameday" ? "Official matches. Tracked separately from scrims." : "Every map, every round. Higher tier opponents count for more."}
        actions={
          isAdmin && (
            <button className="btn btn-primary" onClick={() => tools.openForm(kind, undefined, true)}>
              <Icon name="plus" /> {kind === "gameday" ? "Add gameday" : "Log a scrim"}
            </button>
          )
        }
      />

      <section className="grid grid-kpi" aria-label={`${label} summary`}>
        <div className="card kpi">
          <span className="kpi-label">Record</span>
          <span className="kpi-value">
            {sum.wins}–{sum.losses}
            {sum.draws ? `–${sum.draws}` : ""}
          </span>
          <span className="kpi-sub">{sum.matchesPlayed} played</span>
        </div>
        <div className="card kpi">
          <span className="kpi-label">Win rate</span>
          <span className="kpi-value">{pct(sum.winRate)}</span>
          <span className="kpi-sub">
            <Pair raw={pct(sum.winRate)} weighted={pct(sum.wWinRate)} />
          </span>
        </div>
        <div className="card kpi">
          <span className="kpi-label">Round win rate</span>
          <span className="kpi-value">{pct(sum.roundWinRate)}</span>
          <span className="kpi-sub">
            <Pair raw={pct(sum.roundWinRate)} weighted={pct(sum.wRoundWinRate)} />
          </span>
        </div>
        <div className="card kpi">
          <span className="kpi-label">Rounds</span>
          <span className="kpi-value">
            {sum.roundsWon}–{sum.roundsLost}
          </span>
          <span className="kpi-sub">Won–lost</span>
        </div>
      </section>

      {kind === "gameday" && upcoming.length > 0 && (
        <section className="section">
          <div className="section-head">
            <span className="eyebrow">Upcoming gamedays</span>
          </div>
          <div className="stack" style={{ gap: 14 }}>
            {upcoming.map((m) => (
              <BookingCard key={m.id} match={m} tools={tools} />
            ))}
          </div>
        </section>
      )}

      {awaiting.length > 0 && (
        <section className="section">
          <div className="section-head">
            <span className="eyebrow">Awaiting results</span>
          </div>
          <div className="stack" style={{ gap: 14 }}>
            {awaiting.map((m) => (
              <BookingCard key={m.id} match={m} tools={tools} />
            ))}
          </div>
        </section>
      )}

      <section className="section">
        <div className="section-head">
          <span className="eyebrow">Results</span>
        </div>
        {played.length === 0 ? (
          <Empty icon="swords" title="No results logged.">
            {isAdmin ? `Log your first ${label.toLowerCase()} to start the record.` : "Results appear here once the Admin logs them."}
          </Empty>
        ) : (
          <div className="stack" style={{ gap: 14 }}>
            {played.map((m) => (
              <ResultCard key={m.id} match={m} tools={tools} />
            ))}
          </div>
        )}
      </section>
      {tools.modals}
    </div>
  );
}

export function ScrimResults() {
  return <DataGate>{(t) => <Inner {...t} kind="scrim" />}</DataGate>;
}
export function GamedayResults() {
  return <DataGate>{(t) => <Inner {...t} kind="gameday" />}</DataGate>;
}
