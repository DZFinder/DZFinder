import { SwarmStateStorage } from './SwarmStateStorage.ts';

let globalSwarmState: SwarmStateStorage | null = null;

export function setGlobalSwarmState(state: SwarmStateStorage): void {
  globalSwarmState = state;
}

export function getGlobalSwarmState(): SwarmStateStorage {
  if (!globalSwarmState) {
    throw new Error('Global swarm state not initialized. Call setGlobalSwarmState() first.');
  }
  return globalSwarmState;
}

export function hasGlobalSwarmState(): boolean {
  return globalSwarmState !== null;
}
