import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./styles/tokens.css";
import "./styles/base.css";
import { App } from "./shell/App";
import { startSystemPreferenceWatch } from "./shell/settings/instance";
import { SettingsProvider } from "./shell/settings/SettingsProvider";

startSystemPreferenceWatch();

const rootElement = document.getElementById("root");
if (!rootElement) {
  throw new Error("Root element #root not found");
}

createRoot(rootElement).render(
  <StrictMode>
    <SettingsProvider>
      <App />
    </SettingsProvider>
  </StrictMode>,
);
