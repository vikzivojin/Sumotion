import { BrowserRouter, Routes, Route } from "react-router-dom";
import { Home } from "./Home";
import { PlayRoute } from "./pages/PlayRoute";
import { RulesPage } from "./pages/RulesPage";
import { RankBadge } from "./components/RankBadge";

function App() {
  return (
    <BrowserRouter>
      {/* Fixed-position, mounted once here (rather than per-page) so it
          stays in the top-left corner across every route. */}
      <RankBadge />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/play/:shape" element={<PlayRoute />} />
        <Route path="/rules" element={<RulesPage />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
