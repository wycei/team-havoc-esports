import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";
import { AuthProvider, useAuth } from "./lib/auth";
import { AuthScreen, FullScreenError, FullScreenLoader, GateScreen, RecoveryScreen } from "./pages/Auth";
import { Brand } from "./components/Logo";

function Root() {
  const { state, logout } = useAuth();
  if (state.status === "loading") return <FullScreenLoader />;
  if (state.status === "anon") return <AuthScreen notice={state.notice} />;
  if (state.status === "recovery") return <RecoveryScreen />;
  if (state.status === "error") return <FullScreenError message={state.message} />;
  const p = state.profile;
  if (p.status !== "approved") return <GateScreen kind={p.status === "pending" ? "pending" : p.status === "denied" ? "denied" : "removed"} />;
  return (
    <div className="center-screen"><div className="card accent status-card">
      <Brand /><h1 style={{ fontSize: "2rem" }}>Welcome, {p.ign || p.displayName}</h1>
      <p className="muted">You're approved{p.accessRole === "admin" ? " as Admin" : ""}. Team pages are being rolled out next.</p>
      <button className="btn" onClick={() => void logout()}>Log out</button>
    </div></div>
  );
}

createRoot(document.getElementById("root")!).render(<StrictMode><AuthProvider><Root /></AuthProvider></StrictMode>);
