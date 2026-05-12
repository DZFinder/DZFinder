export type StateVariable = string | number | boolean;

export interface GoapState {
  [key: string]: StateVariable;
}

export interface GoapActionContext {
  state: GoapState;
  // Can pass any specific context (e.g. workspace paths, current file)
  context?: Record<string, any>;
}

export interface GoapAction {
  /** Uniquely identifies this action (e.g., "build_project", "read_file") */
  name: string;
  
  /** Short description of what the action does */
  description: string;

  /** Base cost of the action, used by A* to find the cheapest path */
  cost: number;

  /** Return true if the action can run in the given state */
  checkPreconditions: (state: GoapState) => boolean;

  /** Apply the action's effects to a given state, returning the new state */
  applyEffects: (state: GoapState) => GoapState;

  /** 
   * Actually perform the action in the real world 
   * Returns a GoapState representing any newly discovered state after execution, 
   * or throws an error.
   */
  execute?: (context: GoapActionContext) => Promise<GoapState>;
}

export interface GoapGoal {
  name: string;
  /** Returns true if the state satisfies the goal */
  isMet: (state: GoapState) => boolean;
  /** Used as a heuristic for backward search if needed, or defining target states */
  targetState?: GoapState; 
}
