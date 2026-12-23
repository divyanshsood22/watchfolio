import { BrowserRouter, Navigate, Route, Routes } from "react-router";

import AdminPage from "@/pages/AdminPage";
import HomePage from "@/pages/HomePage";
import TitlePage from "@/pages/TitlePage";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route
          path="/movie/:slug"
          element={<TitlePage mediaType="movie" />}
        />
        <Route path="/tv/:slug" element={<TitlePage mediaType="tv" />} />
        <Route path="/admin" element={<AdminPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}