import { useState } from "react";
import { api } from "../lib/api";
import type { Profile } from "../lib/types";
import { Modal, useAction } from "./ui";

/** Admin modal to add a player (no login yet) or edit name, in-game name and Core/Sub. */
export function PlayerFormModal({ player, onClose }: { player?: Profile; onClose: () => void }) {
  const { busy, run } = useAction();
  const [displayName, setDisplayName] = useState(player?.displayName ?? "");
  const [ign, setIgn] = useState(player?.ign ?? "");
  const [rosterRole, setRosterRole] = useState<"core" | "sub">(player?.rosterRole ?? "core");
  const [email, setEmail] = useState(player?.email ?? "");
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!displayName.trim()) return setError("Enter a name.");
    const body: Record<string, unknown> = { displayName, ign, rosterRole };
    if (!player || !player.hasAccount) body.email = email;
    const ok = await run(
      () => api(player ? `/api/admin/players/${player.id}` : "/api/admin/players", { method: player ? "PATCH" : "POST", body }),
      player ? "Player updated." : "Player added.",
    );
    if (ok) onClose();
  };

  return (
    <Modal title={player ? "Edit player" : "Add player"} onClose={onClose}>
      <form onSubmit={submit}>
        <div className="form-grid">
          <label className="field">
            <span>Name</span>
            <input type="text" value={displayName} maxLength={80} onChange={(e) => setDisplayName(e.target.value)} required />
          </label>
          <label className="field">
            <span>In-game name</span>
            <input type="text" value={ign} maxLength={60} onChange={(e) => setIgn(e.target.value)} />
          </label>
          <label className="field">
            <span>Roster role</span>
            <select value={rosterRole} onChange={(e) => setRosterRole(e.target.value as "core" | "sub")}>
              <option value="core">Core</option>
              <option value="sub">Sub</option>
            </select>
          </label>
          {(!player || !player.hasAccount) && (
            <label className="field">
              <span>Email (optional)</span>
              <input type="email" value={email} maxLength={200} onChange={(e) => setEmail(e.target.value)} />
              <span className="hint">Players without a login can still have stats entered for them.</span>
            </label>
          )}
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
            {busy ? "Saving…" : player ? "Save" : "Add player"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
