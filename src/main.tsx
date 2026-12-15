import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import "./styles.css";
import { AuthProvider, useAuth } from "./lib/auth";
import { DataProvider } from "./lib/data";
import { AuthScreen, FullScreenError, FullScreenLoader, GateScreen, RecoveryScreen } from "./pages/Auth";
import { Layout } from "./components/Layout";
import { AdminOnly } from "./components/guard";
import { UiProvider } from "./components/ui";
import Dashboard from "./pages/Dashboard";
import Roster from "./pages/Roster";
import Player from "./pages/Player";
import MyProfile from "./pages/MyProfile";
import Scrims from "./pages/Scrims";
import { GamedayResults, ScrimResults } from "./pages/Results";
import MatchDetail from "./pages/MatchDetail";
import StatsEntry from "./pages/StatsEntry";
import Opponents from "./pages/Opponents";
import Leaderboard from "./pages/Leaderboard";
import MapAnalytics from "./pages/MapAnalytics";
import Stratbook from "./pages/Stratbook";
import Admin from "./pages/Admin";

function Root() {
  const { state } = useAuth();
  if (state.status === "loading") return <FullScreenLoader />;
  if (state.status === "anon") return <AuthScreen notice={state.notice} />;
  if (state.status === "recovery") return <RecoveryScreen />;
  if (state.status === "error") return <FullScreenError message={state.message} />;
  const p = state.profile;
  if (p.status !== "approved") return <GateScreen kind={p.status === "pending" ? "pending" : p.status === "denied" ? "denied" : "removed"} />;
  return (
    <DataProvider>
      <Layout>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/roster" element={<Roster />} />
          <Route path="/roster/:id" element={<Player />} />
          <Route path="/me" element={<MyProfile />} />
          <Route path="/scrims" element={<Scrims />} />
          <Route path="/results" element={<ScrimResults />} />
          <Route path="/gamedays" element={<GamedayResults />} />
          <Route path="/match/:id" element={<MatchDetail />} />
          <Route path="/leaderboard" element={<Leaderboard />} />
          <Route path="/maps" element={<MapAnalytics />} />
          <Route path="/opponents" element={<Opponents />} />
          <Route path="/stratbook" element={<Stratbook />} />
          <Route path="/stats-entry" element={<AdminOnly><StatsEntry /></AdminOnly>} />
          <Route path="/admin" element={<AdminOnly><Admin /></AdminOnly>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Layout>
    </DataProvider>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <UiProvider>
        <AuthProvider>
          <Root />
        </AuthProvider>
      </UiProvider>
    </BrowserRouter>
  </StrictMode>,
);
