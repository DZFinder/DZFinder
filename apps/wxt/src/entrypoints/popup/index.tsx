import React from "react";
import ReactDOM from "react-dom/client";
import { Popup } from "./Popup";
// import { useAuthStore } from "../../store/authStore"; // Deactivated for now
import "@agentix/ui/globals.css";

function RootPopup() {
  // Authentication check is temporarily disabled due to Entra ID admin consent requirements.
  // const { isAuthenticated, login } = useAuthStore();
  
  return <Popup />;
}

const root = document.getElementById("root");
if (root) {
  ReactDOM.createRoot(root).render(
    <React.StrictMode>
      <RootPopup />
    </React.StrictMode>,
  );
}
