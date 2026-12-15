import { Link } from "react-router-dom";
import { useMe } from "../lib/auth";
import { fmtShortDate } from "../lib/format";
import { useLoaded } from "../lib/loaded";
import { matchTitle } from "../lib/stats";
import type { Match } from "../lib/types";
import { Icon } from "./Icon";
import { Availability, MapPills, MapResults, MatchScore, RsvpBar, WhenBlock, type useMatchTools } from "./match";
import { TierBadge } from "./ui";

export type Tools = ReturnType<typeof useMatchTools>;

function KindBadge({ match }: { match: Match }) {
  return (
    <>
      {match.kind === "gameday" && <span className="badge warn">Gameday</span>}
      {match.status === "cancelled" && <span className="badge bad">Cancelled</span>}
    </>
  );
}

/** A booked scrim or gameday with RSVP and availability. */
export function BookingCard({ match, tools }: { match: Match; tools: Tools }) {
  const me = useMe();
  const { data, idx } = useLoaded();
  const isAdmin = me.accessRole === "admin";
  const past = +new Date(match.scheduledAt) < Date.now();
  return (
    <article className="card match-card">
      <div className="match-top">
        <div className="stack" style={{ gap: 8 }}>
          <div className="row">
            <Link to={`/match/${match.id}`} className="match-opp row-link">
              {matchTitle(idx, match)}
            </Link>
            <TierBadge tier={match.tier} mult={data.tiers[match.tier]} />
            <KindBadge match={match} />
          </div>
          {match.competition && <span className="small dim">{match.competition}{match.matchType ? ` · ${match.matchType}` : ""}</span>}
          <WhenBlock match={match} />
          <MapPills match={match} />
        </div>
        {match.status === "scheduled" && <RsvpBar match={match} />}
      </div>
      {match.notes && <p className="muted small wrap-anywhere" style={{ margin: 0 }}>{match.notes}</p>}
      {match.status === "scheduled" && <Availability match={match} />}
      {isAdmin && (
        <div className="row">
          {past && match.status === "scheduled" && (
            <button className="btn btn-sm btn-primary" onClick={() => tools.openResults(match)}>
              Enter results
            </button>
          )}
          {match.status === "completed" && (
            <button className="btn btn-sm" onClick={() => tools.openResults(match)}>
              Edit results
            </button>
          )}
          <button className="btn btn-sm" onClick={() => tools.openForm(match.kind, match)}>
            <Icon name="edit" /> Edit
          </button>
          {match.status === "cancelled" ? (
            <button className="btn btn-sm" onClick={() => void tools.setStatus(match, "scheduled")}>
              Reopen
            </button>
          ) : (
            <button className="btn btn-sm btn-danger" onClick={() => void tools.setStatus(match, "cancelled")}>
              Cancel
            </button>
          )}
          <button className="btn btn-sm btn-ghost" onClick={() => void tools.remove(match)}>
            <Icon name="trash" /> Delete
          </button>
        </div>
      )}
    </article>
  );
}

/** A played scrim or gameday with its per-map results. */
export function ResultCard({ match, tools }: { match: Match; tools: Tools }) {
  const me = useMe();
  const { data, idx } = useLoaded();
  const isAdmin = me.accessRole === "admin";
  return (
    <article className="card match-card">
      <div className="match-top">
        <div className="stack" style={{ gap: 8 }}>
          <div className="row">
            <Link to={`/match/${match.id}`} className="match-opp row-link">
              {matchTitle(idx, match)}
            </Link>
            <TierBadge tier={match.tier} mult={data.tiers[match.tier]} />
            <KindBadge match={match} />
          </div>
          {match.competition && <span className="small dim">{match.competition}{match.matchType ? ` · ${match.matchType}` : ""}</span>}
          <span className="small dim">{fmtShortDate(match.scheduledAt, match.timezone)}</span>
        </div>
        <MatchScore match={match} />
      </div>
      <MapResults match={match} />
      <div className="row">
        <Link className="btn btn-sm" to={`/match/${match.id}`}>
          Stats <Icon name="right" />
        </Link>
        {match.vodUrl && (
          <a className="btn btn-sm btn-ghost" href={match.vodUrl} target="_blank" rel="noopener noreferrer">
            VOD <Icon name="external" />
          </a>
        )}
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
            <button className="btn btn-sm btn-ghost" onClick={() => void tools.remove(match)}>
              <Icon name="trash" /> Delete
            </button>
          </>
        )}
      </div>
    </article>
  );
}
