import React from "react";
import ReactDOM from "react-dom/client";
import { SidePanel } from "../../sidepanel/SidePanel";
// import { useAuthStore } from "../../store/authStore"; // Deactivated for now
import "@agentix/ui/globals.css";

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
