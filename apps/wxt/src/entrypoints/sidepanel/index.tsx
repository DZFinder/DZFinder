import React from "react";
import ReactDOM from "react-dom/client";
import { SidePanel } from "../../sidepanel/SidePanel";
// import { useAuthStore } from "../../store/authStore"; // Deactivated for now
import { applyInitialTheme } from "../../utils/useTheme";
import { SETTINGS_STORAGE_KEY, type Theme } from "../../store/appStore";
import "@agentix/ui/globals.css";

// Apply theme immediately before React renders to prevent flash
chrome.storage.sync.get(SETTINGS_STORAGE_KEY).then((result) => {
  const prefs = result[SETTINGS_STORAGE_KEY] as { theme?: Theme } | undefined;
  applyInitialTheme(prefs?.theme ?? "system");
}).catch(() => {
  // Fallback to system theme if storage fails
  applyInitialTheme("system");
});

function RootApp() {
  // Authentication check is temporarily disabled due to Entra ID admin consent requirements.
  // const { isAuthenticated, login } = useAuthStore();
  
  return <SidePanel />;
}

const root = document.getElementById("root");
if (root) {
  ReactDOM.createRoot(root).render(
    <React.StrictMode>
      <RootApp />
    </React.StrictMode>,
  );
}
