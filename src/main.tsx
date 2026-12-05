import React from "react";
import ReactDOM from "react-dom/client";
import "./App.css";
import { Licenca } from "./pages/auth/Licenca";
import { HashRouter, Routes, Route, Navigate } from "react-router-dom";
import { Login } from "./pages/auth/Login";
import { SessaoProvider } from "./contexts/SessaoContext";

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <HashRouter>
      <SessaoProvider>
        <Routes>
          <Route path="/" element={<Licenca />}></Route>
          <Route path="/login" element={<Login />}></Route>

          {/* Qualquer rota direta retorna para Licença */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </SessaoProvider>
    </HashRouter>
  </React.StrictMode>,
);
