import { Route, Routes } from "react-router-dom";
import { Navbar } from "./components/Navbar";
import { Home } from "./pages/Home";
import { SubmitProject } from "./pages/SubmitProject";
import { Profile } from "./pages/Profile";

export function App() {
  return (
    <div className="min-h-screen">
      <Navbar />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/submit" element={<SubmitProject />} />
        <Route path="/profile" element={<Profile />} />
      </Routes>
    </div>
  );
}
