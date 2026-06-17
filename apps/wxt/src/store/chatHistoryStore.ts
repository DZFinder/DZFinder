/**
 * Chat persistence layer using chrome.storage.local.
 *
 * Layout in storage:
 *   agentix-active-chat  → ChatBubbleMessage[]   (current session)
 *   agentix-chat-index   → ArchivedChat[]         (list of past chats, newest first)
 *   agentix-chat-<id>    → ChatBubbleMessage[]    (individual archived chat messages)
 *
 * Max 50 archived chats; oldest are pruned automatically.
 */

import type { ChatBubbleMessage } from "@agentix/ui";

export interface ArchivedChat {
  id: string;
  title: string;     // first user message, truncated
  createdAt: number;
  updatedAt: number;
  messageCount: number;
  modelId?: string;
}

const ACTIVE_KEY   = "agentix-active-chat";
const INDEX_KEY    = "agentix-chat-index";
const CHAT_PREFIX  = "agentix-chat-";
const MAX_ARCHIVED = 50;

/**
 * Strip fields that may not be JSON-serializable before writing to storage.
 * blob: URLs become empty strings; undefined fields are omitted.
 */
function sanitize(messages: ChatBubbleMessage[]): ChatBubbleMessage[] {
  return messages.map((m) => ({
    ...m,
    isStreaming: false,           // never persist a streaming state
    // blob: URLs in nativeImages are session-only — filter them out
    nativeImages: m.nativeImages?.filter((img) => !img.startsWith("blob:")),
  }));
}

// ── Active chat ────────────────────────────────────────────────────────────

export async function loadActiveChat(): Promise<ChatBubbleMessage[]> {
  try {
    const result = await chrome.storage.local.get(ACTIVE_KEY);
    const msgs = (result[ACTIVE_KEY] as ChatBubbleMessage[] | undefined) ?? [];
    console.log(`[AgentiX] loadActiveChat: ${msgs.length} messages`);
    return msgs;
  } catch (e) {
    console.error("[AgentiX] loadActiveChat failed:", e);
    return [];
  }
}

export async function saveActiveChat(messages: ChatBubbleMessage[]): Promise<void> {
  try {
    if (messages.length === 0) return;
    await chrome.storage.local.set({ [ACTIVE_KEY]: sanitize(messages) });
  } catch (e) {
    console.error("[AgentiX] saveActiveChat failed:", e);
  }
}

export async function clearActiveChat(): Promise<void> {
  try {
    console.log("[AgentiX] Clearing active chat storage");
    await chrome.storage.local.remove(ACTIVE_KEY);
  } catch (e) {
    console.error("[AgentiX] clearActiveChat failed:", e);
  }
}

// ── Archive ──────────────────────────────────────────────────────────────────

export async function loadChatIndex(): Promise<ArchivedChat[]> {
  try {
    const result = await chrome.storage.local.get(INDEX_KEY);
    const index = (result[INDEX_KEY] as ArchivedChat[] | undefined) ?? [];
    console.log(`[AgentiX] loadChatIndex: ${index.length} chats`);
    return index;
  } catch (e) {
    console.error("[AgentiX] loadChatIndex failed:", e);
    return [];
  }
}

function deriveTitle(messages: ChatBubbleMessage[]): string {
  const firstUser = messages.find((m) => m.role === "user");
  const raw = firstUser?.content ?? "New chat";
  return raw.length > 60 ? raw.slice(0, 57) + "…" : raw;
}

/**
 * Archive the current active chat and clear the active slot.
 * Returns the id of the archived chat, or null if there was nothing to archive.
 */
export async function archiveActiveChat(
  messages: ChatBubbleMessage[],
  modelId?: string,
): Promise<string | null> {
  if (messages.length === 0) {
    console.warn("[AgentiX] archiveActiveChat: no messages to archive");
    return null;
  }

  const id = crypto.randomUUID();
  const now = Date.now();
  const entry: ArchivedChat = {
    id,
    title: deriveTitle(messages),
    createdAt: now,
    updatedAt: now,
    messageCount: messages.length,
    modelId,
  };

  try {
    // Save messages
    await chrome.storage.local.set({ [`${CHAT_PREFIX}${id}`]: sanitize(messages) });
    console.log(`[AgentiX] Archived chat ${id} with ${messages.length} messages`);

    // Update index
    const index = await loadChatIndex();
    const updated = [entry, ...index].slice(0, MAX_ARCHIVED);

    // Prune oldest if we hit the cap
    if (index.length >= MAX_ARCHIVED) {
      const pruned = index.filter((_, i) => i >= MAX_ARCHIVED - 1);
      if (pruned.length > 0) {
        await chrome.storage.local.remove(pruned.map((c) => `${CHAT_PREFIX}${c.id}`));
      }
    }

    await chrome.storage.local.set({ [INDEX_KEY]: updated });
    console.log(`[AgentiX] Chat index updated: ${updated.length} entries`);
    
    await clearActiveChat();
    return id;
  } catch (e) {
    console.error("[AgentiX] archiveActiveChat failed:", e);
    return null;
  }
}

/**
 * Archive messages from a session with a custom title.
 * Unlike archiveActiveChat, this does NOT clear the active chat slot.
 * Returns the id of the archived chat, or null if there was nothing to archive.
 */
export async function archiveSessionMessages(
  messages: ChatBubbleMessage[],
  title?: string,
  modelId?: string,
): Promise<string | null> {
  if (messages.length === 0) {
    console.warn("[AgentiX] archiveSessionMessages: no messages to archive");
    return null;
  }

  const id = crypto.randomUUID();
  const now = Date.now();
  const entry: ArchivedChat = {
    id,
    title: title || deriveTitle(messages),
    createdAt: now,
    updatedAt: now,
    messageCount: messages.length,
    modelId,
  };

  try {
    // Save messages
    await chrome.storage.local.set({ [`${CHAT_PREFIX}${id}`]: sanitize(messages) });
    console.log(`[AgentiX] Archived session ${id} with ${messages.length} messages`);

    // Update index
    const index = await loadChatIndex();
    const updated = [entry, ...index].slice(0, MAX_ARCHIVED);

    // Prune oldest if we hit the cap
    if (index.length >= MAX_ARCHIVED) {
      const pruned = index.filter((_, i) => i >= MAX_ARCHIVED - 1);
      if (pruned.length > 0) {
        await chrome.storage.local.remove(pruned.map((c) => `${CHAT_PREFIX}${c.id}`));
      }
    }

    await chrome.storage.local.set({ [INDEX_KEY]: updated });
    console.log(`[AgentiX] Chat index updated: ${updated.length} entries`);
    
    return id;
  } catch (e) {
    console.error("[AgentiX] archiveSessionMessages failed:", e);
    return null;
  }
}

export async function loadArchivedChat(id: string): Promise<ChatBubbleMessage[]> {
  try {
    const result = await chrome.storage.local.get(`${CHAT_PREFIX}${id}`);
    return (result[`${CHAT_PREFIX}${id}`] as ChatBubbleMessage[] | undefined) ?? [];
  } catch (e) {
    console.error("[AgentiX] loadArchivedChat failed:", e);
    return [];
  }
}

export async function deleteArchivedChat(id: string): Promise<void> {
  try {
    await chrome.storage.local.remove(`${CHAT_PREFIX}${id}`);
    const index = await loadChatIndex();
    await chrome.storage.local.set({
      [INDEX_KEY]: index.filter((c) => c.id !== id),
    });
    console.log(`[AgentiX] Deleted archived chat ${id}`);
  } catch (e) {
    console.error("[AgentiX] deleteArchivedChat failed:", e);
  }
}
