import { useState, type FormEvent, type ReactNode } from "react";
import { AuthError, MissingIdentityError, login, requestPasswordRecovery, signup, updateUser } from "@netlify/identity";
import { Brand } from "../components/Logo";
import { Icon } from "../components/Icon";
import { ErrorBox } from "../components/ui";
import { useAuth } from "../lib/auth";

function authMessage(e: unknown, ctx: "login" | "signup" | "recovery" | "update") {
  if (e instanceof MissingIdentityError) return "Login isn't available in this environment yet.";
  if (e instanceof AuthError) {
    if (ctx === "login" && e.status === 401) {
      return /confirm/i.test(e.message) ? "Confirm your email first. Check your inbox for the confirmation link." : "Invalid email or password.";
    }
    if (e.status === 403) return "Sign-ups are currently closed. Ask the Admin for an invite.";
    if (e.status === 422) return ctx === "signup" ? "Check your email and use a password of at least 8 characters. This email may already be registered." : e.message;
    if (e.status === 429) return "Too many requests. Check your inbox for the earlier email, or try again in a few minutes.";
    return e.message;
  }
  return (e as Error)?.message || "Something went wrong. Try again.";
}

function AuthFrame({ children }: { children: ReactNode }) {
  return (
    <div className="auth-wrap">
      <section className="auth-art" aria-hidden="true">
        <Brand />
        <div className="slogan">
          Breach.
          <span>Clear.</span>
          Hold.
        </div>
        <p className="mono small dim">TEAM HAVOC // OPERATIONS HUB // RAINBOW SIX SIEGE</p>
      </section>
      <section className="auth-panel">
        <div className="auth-box">{children}</div>
      </section>
    </div>
  );
}

type View = "login" | "signup" | "forgot";

export function AuthScreen({ notice }: { notice?: string }) {
  const [view, setView] = useState<View>("login");
  return (
    <AuthFrame>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <span className="eyebrow">{view === "login" ? "Squad access" : view === "signup" ? "Join the roster" : "Password reset"}</span>
      </div>
      {notice && <ErrorBox message={notice} />}
      {view === "login" && <LoginForm onSwitch={setView} />}
      {view === "signup" && <SignupForm onSwitch={setView} />}
      {view === "forgot" && <ForgotForm onSwitch={setView} />}
    </AuthFrame>
  );
}

function LoginForm({ onSwitch }: { onSwitch: (v: View) => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await login(email.trim(), password);
      // AuthProvider reloads on the login event.
    } catch (err) {
      setError(authMessage(err, "login"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <h1>Log in</h1>
      <form onSubmit={submit}>
        <label className="field">
          <span>Email</span>
          <input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="field">
          <span>Password</span>
          <input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        {error && <ErrorBox message={error} />}
        <button className="btn btn-primary btn-block" disabled={busy}>
          {busy ? "Logging in…" : "Log in"}
        </button>
      </form>
      <div className="auth-links">
        <button onClick={() => onSwitch("forgot")}>Forgot password?</button>
        <button onClick={() => onSwitch("signup")}>New player? Create an account</button>
      </div>
    </>
  );
}

function SignupForm({ onSwitch }: { onSwitch: (v: View) => void }) {
  const [name, setName] = useState("");
  const [ign, setIgn] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < 8) return setError("Use at least 8 characters for your password.");
    if (password !== confirm) return setError("Passwords don't match.");
    setBusy(true);
    try {
      const user = await signup(email.trim(), password, { full_name: name.trim(), ign: ign.trim() });
      if (!user.confirmedAt) setSent(true);
    } catch (err) {
      setError(authMessage(err, "signup"));
    } finally {
      setBusy(false);
    }
  };

  if (sent) {
    return (
      <>
        <h1>Check your inbox</h1>
        <div className="notice good">
          If this address can receive a confirmation email, one is on its way to <b>{email}</b>. Click the link in it to confirm your
          account, then log in. After that the Admin approves your access.
        </div>
        <button className="btn btn-block" onClick={() => onSwitch("login")}>
          Back to log in
        </button>
      </>
    );
  }

  return (
    <>
      <h1>Sign up</h1>
      <p className="muted small">New accounts wait for Admin approval before they can see team data.</p>
      <form onSubmit={submit}>
        <div className="form-grid cols-2">
          <label className="field">
            <span>Name</span>
            <input type="text" autoComplete="name" required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <label className="field">
            <span>In-game name</span>
            <input type="text" maxLength={60} value={ign} onChange={(e) => setIgn(e.target.value)} />
          </label>
        </div>
        <label className="field">
          <span>Email</span>
          <input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <div className="form-grid cols-2">
          <label className="field">
            <span>Password</span>
            <input type="password" autoComplete="new-password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} />
          </label>
          <label className="field">
            <span>Confirm password</span>
            <input type="password" autoComplete="new-password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          </label>
        </div>
        {error && <ErrorBox message={error} />}
        <button className="btn btn-primary btn-block" disabled={busy}>
          {busy ? "Creating account…" : "Create account"}
        </button>
      </form>
      <div className="auth-links">
        <button onClick={() => onSwitch("login")}>Already have an account? Log in</button>
      </div>
    </>
  );
}

function ForgotForm({ onSwitch }: { onSwitch: (v: View) => void }) {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await requestPasswordRecovery(email.trim());
      setSent(true);
    } catch (err) {
      if (err instanceof AuthError && err.status === 404) setSent(true);
      else setError(authMessage(err, "recovery"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <h1>Reset password</h1>
      {sent ? (
        <div className="notice good">If an account exists for that email, a reset link is on its way. It opens this site so you can set a new password.</div>
      ) : (
        <form onSubmit={submit}>
          <p className="muted small">Enter your account email and we'll send you a link to set a new password.</p>
          <label className="field">
            <span>Email</span>
            <input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          {error && <ErrorBox message={error} />}
          <button className="btn btn-primary btn-block" disabled={busy}>
            {busy ? "Sending…" : "Send reset link"}
          </button>
        </form>
      )}
      <div className="auth-links">
        <button onClick={() => onSwitch("login")}>Back to log in</button>
      </div>
    </>
  );
}

export function RecoveryScreen() {
  const { finishRecovery } = useAuth();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < 8) return setError("Use at least 8 characters.");
    if (password !== confirm) return setError("Passwords don't match.");
    setBusy(true);
    try {
      await updateUser({ password });
      window.history.replaceState(null, "", "/");
      finishRecovery();
    } catch (err) {
      setError(authMessage(err, "update"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthFrame>
      <span className="eyebrow">Password reset</span>
      <h1>Set a new password</h1>
      <form onSubmit={submit}>
        <label className="field">
          <span>New password</span>
          <input type="password" autoComplete="new-password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        <label className="field">
          <span>Confirm new password</span>
          <input type="password" autoComplete="new-password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        </label>
        {error && <ErrorBox message={error} />}
        <button className="btn btn-primary btn-block" disabled={busy}>
          {busy ? "Saving…" : "Save new password"}
        </button>
      </form>
    </AuthFrame>
  );
}

export function GateScreen({ kind }: { kind: "pending" | "denied" | "removed" }) {
  const { reload, logout, state } = useAuth();
  const [checking, setChecking] = useState(false);
  const name = state.status === "ready" ? state.profile.displayName : "";
  const pending = kind === "pending";
  return (
    <div className="center-screen">
      <div className="card accent status-card">
        <Brand />
        {pending ? <div className="radar" aria-hidden="true" /> : <Icon name="shield" size={56} className="dim" />}
        <span className="eyebrow">{pending ? "Pending approval" : "Access denied"}</span>
        <h1 style={{ fontSize: "2.2rem" }}>{pending ? `Stand by${name ? `, ${name}` : ""}` : "No access"}</h1>
        <p className="muted">
          {pending
            ? "Your account is set up. The team Admin needs to approve it before you can see the roster, scrims and stats. Check back once you've been approved."
            : "Your account doesn't have access to Team Havoc. If you think this is a mistake, contact the team Admin."}
        </p>
        <div className="row" style={{ justifyContent: "center" }}>
          {pending && (
            <button
              className="btn btn-primary"
              disabled={checking}
              onClick={async () => {
                setChecking(true);
                await reload();
                setChecking(false);
              }}
            >
              {checking ? "Checking…" : "Check again"}
            </button>
          )}
          <button className="btn" onClick={() => void logout()}>
            <Icon name="logout" /> Log out
          </button>
        </div>
      </div>
    </div>
  );
}

export function FullScreenLoader() {
  return (
    <div className="center-screen" aria-busy="true">
      <div className="stack" style={{ alignItems: "center", gap: 18 }}>
        <div className="radar" />
        <span className="eyebrow">Loading</span>
      </div>
    </div>
  );
}

export function FullScreenError({ message }: { message: string }) {
  const { reload, logout } = useAuth();
  return (
    <div className="center-screen">
      <div className="card status-card">
        <ErrorBox message={message} />
        <div className="row">
          <button className="btn btn-primary" onClick={() => void reload()}>
            Try again
          </button>
          <button className="btn" onClick={() => void logout()}>
            Log out
          </button>
        </div>
      </div>
    </div>
  );
}
