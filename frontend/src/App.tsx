import { BrowserRouter, Routes, Route } from "react-router-dom";
import { Home } from "./Home";
import { PlayRoute } from "./pages/PlayRoute";
import { RulesPage } from "./pages/RulesPage";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/play/:shape" element={<PlayRoute />} />
        <Route path="/rules" element={<RulesPage />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
