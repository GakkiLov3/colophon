import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { initDesktopLinks } from "./lib/desktop";
import { initPwa } from "./lib/pwa";
import "./styles.css";
import "./atelier.css";

initDesktopLinks();
initPwa();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);
