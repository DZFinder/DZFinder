import type {
  ThreadState,
  GraphNode,
  GraphEdge,
  NodeName,
  EdgeTarget,
  ConditionalEdge,
  DirectEdge,
  GraphExecutionContext,
  GraphRunResult,
  Checkpoint,
} from "./types.ts";
import { applyThreadStateUpdate } from "./types.ts";
import type { CheckpointManager } from "./CheckpointManager.ts";
import type { ThreadStore } from "./ThreadStore.ts";

const START_NODE = "__start__";
const END_NODE = "__end__";

export class StateGraph {
  private nodes: Map<NodeName, GraphNode> = new Map();
  private edges: Map<NodeName, GraphEdge> = new Map();
  private entryNode: NodeName | null = null;
  private checkpointManager: CheckpointManager | null;
  private threadStore: ThreadStore | null;

  constructor(checkpointManager?: CheckpointManager, threadStore?: ThreadStore) {
    this.checkpointManager = checkpointManager ?? null;
    this.threadStore = threadStore ?? null;
  }

  addNode(node: GraphNode): this {
    if (node.name === START_NODE || node.name === END_NODE) {
      throw new Error(`Cannot add node with reserved name "${node.name}"`);
    }
    if (this.nodes.has(node.name)) {
      throw new Error(`Node "${node.name}" already exists`);
    }
    this.nodes.set(node.name, node);
    return this;
  }

  addEdge(source: NodeName, target: EdgeTarget): this {
    if (this.edges.has(source)) {
      throw new Error(`Edge from "${source}" already defined; use conditional edges for branching`);
    }
    this.edges.set(source, { source, target });
    return this;
  }

  addConditionalEdge(source: NodeName, condition: (state: ThreadState) => EdgeTarget): this {
    if (this.edges.has(source)) {
      throw new Error(`Edge from "${source}" already defined`);
    }
    this.edges.set(source, { source, condition } as ConditionalEdge);
    return this;
  }

  setEntryPoint(nodeName: NodeName): this {
    if (!this.nodes.has(nodeName)) {
      throw new Error(`Node "${nodeName}" not found`);
    }
    this.entryNode = nodeName;
    return this;
  }

  private resolveNext(currentNode: NodeName, state: ThreadState): EdgeTarget {
    const edge = this.edges.get(currentNode);
    if (!edge) return END_NODE;
    if ("condition" in edge && typeof edge.condition === "function") {
      return edge.condition(state);
    }
    return (edge as DirectEdge).target;
  }

  async run(
    initialState: ThreadState,
    context: GraphExecutionContext,
    fromNode?: NodeName,
  ): Promise<GraphRunResult> {
    if (!this.entryNode) {
      throw new Error("Entry point not set; call setEntryPoint()");
    }

    let state = initialState;
    let currentNode: NodeName = fromNode ?? this.entryNode;
    const checkpoints: Checkpoint[] = [];
    let completed = false;
    let interruptedAt: NodeName | undefined;

    state.threadData.currentNode = currentNode;
    state.threadData.iteration = 0;

    while (
      currentNode !== END_NODE &&
      state.threadData.iteration < state.threadData.maxIterations
    ) {
      if (context.signal?.aborted) {
        interruptedAt = currentNode;
        state.threadData.status = "interrupted";
        break;
      }

      const node = this.nodes.get(currentNode);
      if (!node) {
        throw new Error(`Node "${currentNode}" not found in graph`);
      }

      const update = await node.execute(state, context);
      state = applyThreadStateUpdate(state, update);
      state.threadData.iteration++;
      state.threadData.currentNode = currentNode;

      if (this.checkpointManager) {
        const checkpoint = await this.checkpointManager.save(state, currentNode);
        checkpoints.push(checkpoint);
      }

      if (this.threadStore) {
        await this.threadStore.updateFromState(state);
      }

      const next = this.resolveNext(currentNode, state);
      if (next === END_NODE) {
        completed = true;
        state.threadData.status = "completed";
        break;
      }
      currentNode = next;
    }

    if (!completed && !interruptedAt) {
      state.threadData.status = "error";
    }

    return {
      finalState: state,
      checkpoints,
      completed,
      interruptedAt,
    };
  }

  async resume(
    threadId: string,
    context: GraphExecutionContext,
  ): Promise<GraphRunResult> {
    if (!this.checkpointManager) {
      throw new Error("Cannot resume without a CheckpointManager");
    }

    const checkpoint = await this.checkpointManager.loadLatest(threadId);
    if (!checkpoint) {
      throw new Error(`No checkpoint found for thread "${threadId}"`);
    }

    const nextNode = this.resolveNext(checkpoint.nodeName, checkpoint.state);
    if (nextNode === END_NODE) {
      return {
        finalState: checkpoint.state,
        checkpoints: [checkpoint],
        completed: true,
      };
    }

    return this.run(checkpoint.state, context, nextNode);
  }

  getNodeNames(): NodeName[] {
    return Array.from(this.nodes.keys());
  }

  getEdgeMap(): Map<NodeName, GraphEdge> {
    return new Map(this.edges);
  }

  getEntryPoint(): NodeName | null {
    return this.entryNode;
  }

  validate(): string[] {
    const errors: string[] = [];

    if (!this.entryNode) {
      errors.push("No entry point set");
    }

    for (const [name, node] of this.nodes) {
      if (!this.edges.has(name)) {
        errors.push(`Node "${name}" has no outgoing edge`);
      }
    }

    for (const [source, edge] of this.edges) {
      if (source !== START_NODE && !this.nodes.has(source)) {
        errors.push(`Edge from unknown node "${source}"`);
      }
      if ("target" in edge && edge.target !== END_NODE && !this.nodes.has(edge.target)) {
        errors.push(`Edge to unknown node "${edge.target}"`);
      }
    }

    return errors;
  }
}
