import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import "./styles.css";
import { AuthProvider, useAuth } from "./lib/auth";
import { DataProvider } from "./lib/data";
import { UiProvider, DataGate } from "./components/ui";
import { AuthScreen, FullScreenError, FullScreenLoader, GateScreen, RecoveryScreen } from "./pages/Auth";
import { Layout } from "./components/Layout";
import { Dashboard, Roster, Player, MatchList, Results, Leaderboard, Maps, Opponents, Stratbook, Me, StatsEntry, Admin } from "./pages/AppPages";

function Root() {
  const { state } = useAuth();
  if (state.status === "loading") return <FullScreenLoader />;
  if (state.status === "anon") return <AuthScreen notice={state.notice} />;
  if (state.status === "recovery") return <RecoveryScreen />;
  if (state.status === "error") return <FullScreenError message={state.message} />;
  if (state.profile.status !== "approved") {
    return <GateScreen kind={state.profile.status === "pending" ? "pending" : state.profile.status === "denied" ? "denied" : "removed"} />;
  }
  return (
    <DataProvider>
      <UiProvider>
        <Layout>
          <DataGate>
            {() => (
              <Routes>
                <Route path="/" element={<Dashboard />} />
                <Route path="/roster" element={<Roster />} />
                <Route path="/player/:id" element={<Player />} />
                <Route path="/scrims" element={<MatchList kind="scrim" />} />
                <Route path="/results" element={<Results />} />
                <Route path="/gamedays" element={<MatchList kind="gameday" />} />
                <Route path="/gameday-results" element={<Results kind="gameday" />} />
                <Route path="/leaderboard" element={<Leaderboard />} />
                <Route path="/maps" element={<Maps />} />
                <Route path="/opponents" element={<Opponents />} />
                <Route path="/stratbook" element={<Stratbook />} />
                <Route path="/me" element={<Me />} />
                <Route path="/stats-entry" element={<StatsEntry />} />
                <Route path="/admin" element={<Admin />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            )}
          </DataGate>
        </Layout>
      </UiProvider>
    </DataProvider>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <AuthProvider>
      <BrowserRouter>
        <Root />
      </BrowserRouter>
    </AuthProvider>
  </StrictMode>
);
