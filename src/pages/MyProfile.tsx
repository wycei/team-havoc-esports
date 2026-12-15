import { useState } from "react";
import { Link } from "react-router-dom";
import { PageHead, useToast } from "../components/ui";
import { api } from "../lib/api";
import { useAuth, useMe } from "../lib/auth";
import type { Profile } from "../lib/types";

export default function MyProfile() {
  const me = useMe();
  const { setProfile, logout } = useAuth();
  const toast = useToast();
  const [displayName, setDisplayName] = useState(me.displayName);
  const [ign, setIgn] = useState(me.ign);
  const [busy, setBusy] = useState(false);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const { profile } = await api<{ profile: Profile }>("/api/me", { method: "PATCH", body: { displayName, ign } });
      setProfile(profile);
      toast("Profile saved.");
    } catch (err) {
      toast((err as Error).message, true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page" style={{ maxWidth: 640 }}>
      <PageHead eyebrow="Account" title="My profile" sub="Your name and in-game name. Only the Admin can change your roster role." />
      <form className="card accent stack" onSubmit={save} style={{ gap: 16 }}>
        <label className="field">
          <span>Name</span>
          <input type="text" value={displayName} maxLength={80} required onChange={(e) => setDisplayName(e.target.value)} />
        </label>
        <label className="field">
          <span>In-game name</span>
          <input type="text" value={ign} maxLength={60} onChange={(e) => setIgn(e.target.value)} />
        </label>
        <dl className="kv">
          <dt>Email</dt>
          <dd className="wrap-anywhere">{me.email ?? "—"}</dd>
          <dt>Roster</dt>
          <dd>{me.rosterRole === "core" ? "Core" : "Sub"}</dd>
          <dt>Access</dt>
          <dd>{me.accessRole === "admin" ? "Admin" : "Player"}</dd>
        </dl>
        <div className="form-actions" style={{ justifyContent: "space-between" }}>
          <Link className="btn btn-ghost" to={`/roster/${me.id}`}>
            View my stats
          </Link>
          <span className="row">
            <button type="button" className="btn btn-ghost" onClick={() => void logout()}>
              Log out
            </button>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? "Saving…" : "Save"}
            </button>
          </span>
        </div>
      </form>
    </div>
  );
}
