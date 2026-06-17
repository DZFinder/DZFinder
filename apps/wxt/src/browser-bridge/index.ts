/**
 * Browser Bridge Module
 * 
 * Enables bidirectional communication between backend orchestrator and browser APIs.
 * The backend can request ANY browser-side operation and receive the results.
 */

export * from "./types";
export { 
  executeBrowserRequest, 
  postBrowserResult,
  setAudioRecorder,
} from "./handler";
