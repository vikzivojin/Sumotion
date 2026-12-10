import { BrowserRouter, Routes, Route } from "react-router-dom";
import { Home } from "./Home";
import { PlayRoute } from "./pages/PlayRoute";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/play/:shape" element={<PlayRoute />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
