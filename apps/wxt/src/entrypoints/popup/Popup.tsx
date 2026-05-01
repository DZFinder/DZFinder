"use client";

import React, { useEffect, useState } from "react";
import { ExternalLink, Cpu, Zap, FileText, Globe } from "lucide-react";
import type { SWMessage } from "@agentix/inference";

export function Popup() {
  const [isLoaded, setIsLoaded] = useState(false);
  const [modelId, setModelId] = useState<string | null>(null);

  useEffect(() => {
    const swMsg: SWMessage = { type: "GET_STATUS" };
    chrome.runtime
      .sendMessage(swMsg)
      .then((res) => {
        if (res?.isLoaded) {
          setIsLoaded(true);
        }
      })
      .catch(() => {});
  }, []);

  const openSidePanel = async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab?.windowId) {
      await chrome.sidePanel.open({ windowId: tab.windowId });
      window.close();
    }
  };

  return (
    <div className="flex flex-col gap-3 p-4 bg-background text-foreground min-w-[250px]">
      {/* Header Info */}
      <div className="flex items-center justify-between border-b pb-2 mb-1">
         <span className="text-xs font-semibold text-slate-500 tracking-wide">Hafid</span>
         <a 
            href="mailto:user.feedback@example.com?subject=AgentiX%20Wish%20List" 
            title="Register wishes / user feedback"
            className="flex items-center gap-1 text-slate-400 hover:text-slate-600 transition-colors"
          >
            <FileText className="w-3.5 h-3.5" />
            <span className="text-[10px] font-medium uppercase tracking-wider">Feedback</span>
         </a>
      </div>

      {/* Logo + Status */}
      <div className="flex items-center gap-2">
        <span className="text-base font-bold text-primary">AgentiX</span>
        <span className="ml-auto flex items-center gap-1.5 text-xs">
          {isLoaded ? (
            <>
              <Zap className="h-3.5 w-3.5 text-green-500" />
              <span className="text-green-600 dark:text-green-400">Model ready</span>
            </>
          ) : (
            <>
              <Cpu className="h-3.5 w-3.5 text-muted-foreground" />
              <span className="text-muted-foreground">No model loaded</span>
            </>
          )}
        </span>
      </div>

      <p className="text-xs text-muted-foreground">
        On-device AI assistant. All inference runs locally in your browser — no data leaves your
        device.
      </p>

      <button
        onClick={() => void openSidePanel()}
        className="flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 transition-opacity"
      >
        Open Chat
        <ExternalLink className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
