import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { BookingCard } from "../components/cards";
import { Icon } from "../components/Icon";
import { useMatchTools } from "../components/match";
import { DataGate, Empty, PageHead, Seg } from "../components/ui";
import { useMe } from "../lib/auth";
import { isUpcoming } from "../lib/rating";
import { matchTitle, type Index } from "../lib/stats";
import type { Match, TeamData } from "../lib/types";

const DOW = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const key = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
const hhmm = (d: Date) => new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" }).format(d);

function Calendar({ data, idx }: { data: TeamData; idx: Index }) {
  const [cursor, setCursor] = useState(() => {
    const n = new Date();
    return new Date(n.getFullYear(), n.getMonth(), 1);
  });
  const byDay = useMemo(() => {
    const map = new Map<string, Match[]>();
    for (const m of data.matches) {
      const k = key(new Date(m.scheduledAt));
      map.set(k, [...(map.get(k) ?? []), m]);
    }
    return map;
  }, [data.matches]);

  const first = new Date(cursor);
  const offset = (first.getDay() + 6) % 7; // Monday first
  const start = new Date(first.getFullYear(), first.getMonth(), 1 - offset);
  const days = Array.from({ length: 42 }, (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
  const todayKey = key(new Date());
  const title = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric" }).format(cursor);

  return (
    <div className="card">
      <div className="card-head">
        <button className="btn btn-sm btn-ghost" aria-label="Previous month" onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))}>
          <Icon name="left" />
        </button>
        <span className="card-title">{title}</span>
        <button className="btn btn-sm btn-ghost" aria-label="Next month" onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))}>
          <Icon name="right" />
        </button>
      </div>
      <div className="table-wrap">
        <div className="cal" style={{ minWidth: 560 }}>
          {DOW.map((d) => (
            <div className="cal-dow" key={d}>
              {d}
            </div>
          ))}
          {days.map((d) => {
            const k = key(d);
            const events = byDay.get(k) ?? [];
            return (
              <div key={k} className={`cal-day ${d.getMonth() !== cursor.getMonth() ? "out" : ""} ${k === todayKey ? "today" : ""}`}>
                <span className="cal-num">{d.getDate()}</span>
                {events.map((m) => (
                  <Link key={m.id} to={`/match/${m.id}`} className={`cal-ev ${m.kind} ${m.status}`} title={`${matchTitle(idx, m)} · ${hhmm(new Date(m.scheduledAt))}`}>
                    {hhmm(new Date(m.scheduledAt))} {idx.opponentById.get(m.opponentId)?.name ?? "?"}
                  </Link>
                ))}
              </div>
            );
          })}
        </div>
      </div>
      <p className="small dim" style={{ marginBottom: 0 }}>
        Times shown in your local timezone. Orange-edged entries are gamedays.
      </p>
    </div>
  );
}

function Inner({ data, idx }: { data: TeamData; idx: Index }) {
  const me = useMe();
  const isAdmin = me.accessRole === "admin";
  const tools = useMatchTools();
  const [view, setView] = useState<"list" | "calendar">("list");
  const scrims = data.matches.filter((m) => m.kind === "scrim");
  const upcoming = scrims.filter((m) => isUpcoming(m)).sort((a, b) => +new Date(a.scheduledAt) - +new Date(b.scheduledAt));
  const earlier = scrims.filter((m) => !isUpcoming(m)).slice(0, 8);

  return (
    <div className="page">
      <PageHead
        eyebrow="Team"
        title="Scrim Booking"
        sub="Book scrims, lock in five, hit the maps."
        actions={
          <>
            <Seg
              label="View"
              value={view}
              onChange={setView}
              options={[
                { value: "list", label: "List" },
                { value: "calendar", label: "Calendar" },
              ]}
            />
            {isAdmin && (
              <button className="btn btn-primary" onClick={() => tools.openForm("scrim")}>
                <Icon name="plus" /> Book scrim
              </button>
            )}
          </>
        }
      />

      {view === "calendar" ? (
        <Calendar data={data} idx={idx} />
      ) : (
        <>
          {upcoming.length === 0 ? (
            <Empty icon="calendar" title="No scrims booked. Quiet before the storm.">
              {isAdmin ? "Book the next one and the squad can RSVP." : "The Admin will book the next scrim."}
            </Empty>
          ) : (
            <div className="stack" style={{ gap: 14 }}>
              {upcoming.map((m) => (
                <BookingCard key={m.id} match={m} tools={tools} />
              ))}
            </div>
          )}
          {earlier.length > 0 && (
            <section className="section">
              <div className="section-head">
                <span className="eyebrow">Earlier and cancelled</span>
                <Link className="card-link small" to="/results">
                  Scrim results →
                </Link>
              </div>
              <div className="stack" style={{ gap: 14 }}>
                {earlier.map((m) => (
                  <BookingCard key={m.id} match={m} tools={tools} />
                ))}
              </div>
            </section>
          )}
        </>
      )}
      {tools.modals}
    </div>
  );
}

export default function Scrims() {
  return <DataGate>{(t) => <Inner {...t} />}</DataGate>;
}
