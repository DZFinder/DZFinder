export interface ToolContext {
  threadId?: string;
  userId?: string;
  sessionId?: string;
  workspaceRoot?: string;
  signal?: AbortSignal;
  [key: string]: unknown;
}

export interface AgentiXTool<TInput = unknown, TOutput = unknown> {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  handler: (input: TInput, context?: ToolContext) => Promise<TOutput>;
  /** Tool category for grouping */
  category?: string;
  /** Alias for category (deprecated, use category) */
  toolCategory?: string;
  tags?: string[];
  version?: string;
  deprecated?: boolean;
  cacheable?: boolean;
  cacheTTL?: number;
  timeout?: number;
  /** Whether tool execution can be deferred */
  deferred?: boolean;
}
