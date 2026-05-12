import type { GoapAction, GoapState, GoapActionContext } from "./types.ts";
import type { BaseAgent } from "../agents/BaseAgent.ts";
import type { GenerateRequest } from "@agentix/inference";

/**
 * Helper to dynamically convert a BaseAgent into an executable GoapAction.
 * This effectively makes "Invoking Agent X" a distinct step in the GOAP path.
 */
export function createGoapActionFromAgent(agent: BaseAgent): GoapAction {
  const capability = agent.capability;

  return {
    // Unique name, e.g., 'dispatch_CodeAgent'
    name: `dispatch_${capability.id}`,
    
    description: capability.description,

    // Base cost for the A* to consider.
    cost: 10,

    // To decide if an agent can be invoked, we look at the required states of the goal vs the current state.
    // In a real Ruflo-style implementation, each agent exposes a robust signature of state mutations.
    checkPreconditions: (state: GoapState) => {
      // e.g. if the agent requires code to exist before testing it:
      // return !!state['code_exists'];
      return true; 
    },

    // What does the agent change in the world? We simulate it advancing the state.
    applyEffects: (state: GoapState) => {
      const simulatedState = { ...state };
      
      // Look at the outputs the agent produces
      capability.skills?.forEach(s => {
        s.outputModes?.forEach(out => {
          simulatedState[`has_${out}`] = true;
        });
      });

      return simulatedState;
    },

    // The actual real-world execution of this Action
    execute: async (context: GoapActionContext): Promise<GoapState> => {
      console.log(`[GOAP] Routing task to agent: ${capability.id}`);
      
      const prompt = context.context?.goalPrompt || capability.description;
      
      // Convert to the signature the agent expects
      const request = {
        messages: [{ role: "user" as const, content: prompt, id: "goap", timestamp: Date.now() }],
        intent: capability.intents[0] || { id: "goap", description: "GOAP" },
        config: { 
          temperature: 0, 
          max_new_tokens: 4096,
          top_p: 1.0,
          top_k: 50,
          repetition_penalty: 1.1,
          do_sample: false
        }
      };

      try {
        // Execute the agent Directly bypassing the router
        let resultString = "";
        for await (const token of agent.execute(request as any)) {
          if (token.text) {
            resultString += token.text;
          }
        }
        
        // Update the tracked world state with the agent's output
        const newState = { ...context.state };
        newState[`executed_${capability.id}`] = true;
        
        // You could theoretically parse `resultString` to extract state updates!
        console.log(`[GOAP] Agent ${capability.id} finished successfully.`);
        
        return newState;
      } catch (error) {
        console.error(`[GOAP] Action ${capability.id} failed:`, error);
        throw error;
      }
    }
  };
}