import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import { KeranjangProvider } from "./context/KeranjangContext";
import { AkunProvider } from "./context/AkunContext";
import { FavoritProvider } from "./context/FavoritContext";
import "./styles/global.css"; // tema + gaya dasar (memuat tema.css)

// Titik masuk aplikasi: React + router.
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <AkunProvider>
        <KeranjangProvider>
          <FavoritProvider>
            <App />
          </FavoritProvider>
        </KeranjangProvider>
      </AkunProvider>
    </BrowserRouter>
  </StrictMode>
);
