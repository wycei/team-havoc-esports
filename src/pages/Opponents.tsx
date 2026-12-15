import { useState } from "react";
import { Icon } from "../components/Icon";
import { DataGate, Empty, Modal, PageHead, TierBadge, useAction, useConfirm } from "../components/ui";
import { api } from "../lib/api";
import { useMe } from "../lib/auth";
import { summarizeMatch, type Index } from "../lib/stats";
import { TIERS, type Opponent, type TeamData, type Tier } from "../lib/types";

function OpponentModal({ opp, data, onClose }: { opp?: Opponent; data: TeamData; onClose: () => void }) {
  const { busy, run } = useAction();
  const [name, setName] = useState(opp?.name ?? "");
  const [tier, setTier] = useState<Tier>(opp?.tier ?? "C");
  const [notes, setNotes] = useState(opp?.notes ?? "");
  const [apply, setApply] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const changed = !!opp && opp.tier !== tier;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setError("Enter the team name.");
    const body: Record<string, unknown> = { name, tier, notes };
    if (changed) body.applyTierToMatches = apply;
    const ok = await run(() => api(opp ? `/api/admin/opponents/${opp.id}` : "/api/admin/opponents", { method: opp ? "PATCH" : "POST", body }), opp ? "Opponent updated." : "Opponent added.");
    if (ok) onClose();
  };

  return (
    <Modal title={opp ? "Edit opponent" : "Add opponent"} onClose={onClose}>
      <form onSubmit={submit}>
        <div className="form-grid">
          <label className="field">
            <span>Team name</span>
            <input type="text" value={name} maxLength={80} required onChange={(e) => setName(e.target.value)} />
          </label>
          <label className="field">
            <span>Tier</span>
            <select value={tier} onChange={(e) => setTier(e.target.value as Tier)}>
              {TIERS.map((t) => (
                <option key={t} value={t}>
                  {t} tier (×{data.tiers[t] ?? "?"})
                </option>
              ))}
            </select>
            <span className="hint">Set once here. Every scrim and gameday against them copies this tier.</span>
          </label>
          {changed && (
            <label className="check">
              <input type="checkbox" checked={apply} onChange={(e) => setApply(e.target.checked)} />
              Also re-weight existing matches against this team
            </label>
          )}
          <label className="field">
            <span>Notes</span>
            <textarea value={notes} maxLength={5000} onChange={(e) => setNotes(e.target.value)} placeholder="Playstyle, favourite bans, roster…" />
          </label>
        </div>
        {error && (
          <p className="field-error" role="alert" style={{ marginTop: 10 }}>
            {error}
          </p>
        )}
        <div className="form-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? "Saving…" : "Save"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function Inner({ data, idx }: { data: TeamData; idx: Index }) {
  const me = useMe();
  const isAdmin = me.accessRole === "admin";
  const { run } = useAction();
  const confirm = useConfirm();
  const [editing, setEditing] = useState<Opponent | "new" | null>(null);

  const record = (id: number) => {
    let w = 0, l = 0, d = 0;
    for (const m of data.matches) {
      if (m.opponentId !== id || m.status === "cancelled") continue;
      const r = summarizeMatch(idx.mapsByMatch.get(m.id) ?? []).result;
      if (r === "W") w++;
      else if (r === "L") l++;
      else if (r === "D") d++;
    }
    return `${w}–${l}${d ? `–${d}` : ""}`;
  };

  const remove = async (o: Opponent) => {
    const ok = await confirm({ title: `Delete ${o.name}?`, message: "This removes the team from your opponent list. Teams with logged matches can't be deleted.", confirmLabel: "Delete", danger: true });
    if (ok) await run(() => api(`/api/admin/opponents/${o.id}`, { method: "DELETE" }), "Opponent deleted.");
  };

  return (
    <div className="page">
      <PageHead
        eyebrow="Intel"
        title="Opponents"
        sub="Every team we face, and how much they count."
        actions={
          isAdmin && (
            <button className="btn btn-primary" onClick={() => setEditing("new")}>
              <Icon name="plus" /> Add opponent
            </button>
          )
        }
      />
      {data.opponents.length === 0 ? (
        <Empty icon="shield" title="No opponents on file.">
          {isAdmin ? "Add a team and set its tier once. It's reused for every match." : "The Admin will add opposing teams."}
        </Empty>
      ) : (
        <div className="card flush">
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>Team</th>
                  <th>Tier</th>
                  <th className="n">Record</th>
                  <th>Notes</th>
                  {isAdmin && <th />}
                </tr>
              </thead>
              <tbody>
                {data.opponents.map((o) => (
                  <tr key={o.id}>
                    <td style={{ fontWeight: 600 }}>{o.name}</td>
                    <td>
                      <TierBadge tier={o.tier} mult={data.tiers[o.tier]} />
                    </td>
                    <td className="n">{record(o.id)}</td>
                    <td className="muted wrap-anywhere" style={{ maxWidth: 360 }}>
                      {o.notes || "—"}
                    </td>
                    {isAdmin && (
                      <td>
                        <span className="row" style={{ flexWrap: "nowrap", justifyContent: "flex-end" }}>
                          <button className="btn btn-sm btn-ghost" onClick={() => setEditing(o)} aria-label={`Edit ${o.name}`}>
                            <Icon name="edit" />
                          </button>
                          <button className="btn btn-sm btn-ghost" onClick={() => void remove(o)} aria-label={`Delete ${o.name}`}>
                            <Icon name="trash" />
                          </button>
                        </span>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
      {editing && <OpponentModal opp={editing === "new" ? undefined : editing} data={data} onClose={() => setEditing(null)} />}
    </div>
  );
}

export default function Opponents() {
  return <DataGate>{(t) => <Inner {...t} />}</DataGate>;
}
