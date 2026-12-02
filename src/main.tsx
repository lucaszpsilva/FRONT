import React from "react";
import ReactDOM from "react-dom/client";
import "./App.css";
import { Licenca } from "./pages/auth/Licenca";
import { HashRouter, Routes, Route, Navigate } from "react-router-dom";

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <HashRouter>
      <Routes>
        <Route path="/" element={<Licenca />}></Route>

        {/* Qualquer rota direta retorna para Licença */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </HashRouter>
  </React.StrictMode>,
);
