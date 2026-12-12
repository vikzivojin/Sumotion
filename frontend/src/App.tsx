import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import { Home } from "./Home";
import { PlayRoute } from "./pages/PlayRoute";
import { DailyPuzzlePage } from "./pages/DailyPuzzlePage";
import { RulesPage } from "./pages/RulesPage";
import { PrivacyPolicyPage } from "./pages/PrivacyPolicyPage";
import { AdminPage } from "./pages/AdminPage";
import { RankBadge } from "./components/RankBadge";
import { AccountBadge } from "./components/AccountBadge";

function AppShell() {
  const location = useLocation();
  // The admin view is its own thing -- it shouldn't show the player's own
  // rank/account chrome (there isn't a "player" on this page, just whoever
  // is checking the data).
  const isAdminRoute = location.pathname === "/admin";

  return (
    <>
      {/* Fixed-position, mounted once here (rather than per-page) so they
          stay in their corners across every route except /admin. */}
      {!isAdminRoute && <RankBadge />}
      {!isAdminRoute && <AccountBadge />}
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/play/:shape" element={<PlayRoute />} />
        <Route path="/daily" element={<DailyPuzzlePage />} />
        <Route path="/rules" element={<RulesPage />} />
        <Route path="/privacy" element={<PrivacyPolicyPage />} />
        {/* No nav link anywhere points here on purpose -- reachable only
            by typing the URL directly. */}
        <Route path="/admin" element={<AdminPage />} />
      </Routes>
    </>
  );
}

function App() {
  return (
    <BrowserRouter>
      <AppShell />
    </BrowserRouter>
  );
}

export default App;
