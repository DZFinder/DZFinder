import { GoapAction, GoapState, GoapGoal } from './types.ts';

interface Node {
  state: GoapState;
  parent: Node | null;
  action: GoapAction | null;
  g: number; // Cost from start
  h: number; // Heuristic cost to goal
  f: number; // g + h
}

export class GoapPlanner {
  constructor(private availableActions: GoapAction[]) {}

  /**
   * Plans a sequence of actions to reach the goal using A* search.
   * Note: This searches FORWARD from initialState. 
   */
  public plan(initialState: GoapState, goal: GoapGoal): GoapAction[] | null {
    const openList: Node[] = [];
    const closedList: Set<string> = new Set();

    const startNode: Node = {
      state: { ...initialState },
      parent: null,
      action: null,
      g: 0,
      h: this.calculateHeuristic(initialState, goal),
      f: 0
    };

    startNode.f = startNode.g + startNode.h;
    openList.push(startNode);

    while (openList.length > 0) {
      // Find node with lowest f cost
      openList.sort((a, b) => a.f - b.f);
      const currentNode = openList.shift() as Node;

      // If we met the goal, reconstruct the path
      if (goal.isMet(currentNode.state)) {
        return this.reconstructPath(currentNode);
      }

      // Add to closed list to avoid revisiting the exact same state setup
      const stateHash = this.hashState(currentNode.state);
      closedList.add(stateHash);

      // Expand neighbors
      for (const action of this.availableActions) {
        if (action.checkPreconditions(currentNode.state)) {
          const newState = action.applyEffects({ ...currentNode.state });
          const newStateHash = this.hashState(newState);

          if (closedList.has(newStateHash)) {
            continue; // Already evaluated this exact state
          }

          const gCost = currentNode.g + action.cost;
          const hCost = this.calculateHeuristic(newState, goal);
          
          const neighborNode: Node = {
            state: newState,
            parent: currentNode,
            action: action,
            g: gCost,
            h: hCost,
            f: gCost + hCost
          };

          // Check if it's already in the open list with a lower cost
          const existingIndex = openList.findIndex(n => this.hashState(n.state) === newStateHash);
          if (existingIndex !== -1) {
            const existingNode = openList[existingIndex];
            if (existingNode && existingNode.g > gCost) {
              openList[existingIndex] = neighborNode; // Update with cheaper path
            }
          } else {
            openList.push(neighborNode);
          }
        }
      }
    }

    // No path found
    return null;
  }

  private reconstructPath(goalNode: Node): GoapAction[] {
    const path: GoapAction[] = [];
    let current: Node | null = goalNode;
    
    while (current != null && current.action !== null) {
      path.unshift(current.action);
      current = current.parent;
    }
    
    return path;
  }

  private calculateHeuristic(state: GoapState, goal: GoapGoal): number {
    // Simple heuristic: count the number of mismatches with the goal's targetState (if provided)
    if (!goal.targetState) return 0; // Fallback to Dijkstra if no heuristic available

    let mismatches = 0;
    for (const [key, value] of Object.entries(goal.targetState)) {
      if (state[key] !== value) {
        mismatches++;
      }
    }
    return mismatches;
  }

  private hashState(state: GoapState): string {
    // Sort keys to ensure deterministic hashing
    const keys = Object.keys(state).sort();
    const parts = keys.map(k => `${k}:${state[k]}`);
    return parts.join('|');
  }
}
