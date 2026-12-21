import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { applyPreferences, loadPreferences } from "./theme/preferences";
import { ThemeProvider } from "./theme/ThemeProvider";
import "./styles/tokens.css";
import "./styles/base.css";
import "./styles/shell.css";
import "./styles/ui.css";
import "./styles/home.css";
import "./styles/activity.css";
import "./styles/goals.css";
import "./styles/insights.css";
import "./styles/you.css";
import "./styles/studio.css";

// Apply stored preferences before first render so no wrong-theme flash occurs.
applyPreferences(loadPreferences());

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ThemeProvider>
      <App />
    </ThemeProvider>
  </StrictMode>,
);
