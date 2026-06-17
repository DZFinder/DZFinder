import fs from 'fs/promises';
import path from 'path';

export interface SwarmState {
  id: string; name: string; goal: string; agentIds: string[]; status: string; createdAt: string; timeout?: number;
}

export interface SwarmRegistration {
  swarmId: string; name: string; endpoint?: string; capabilities?: string[]; registeredAt: string;
}

export interface EphemeralAgent {
  id: string; type: string; parentSwarmId?: string; spawnedAt: string; ttl?: number;
}

export interface Proposal {
  id: string; topic: string; proposedBy: string; data: unknown;
  votes: Array<{ agentId: string; vote: 'yes' | 'no' }>; createdAt: string; votingDeadline?: string;
}

export class SwarmStateStorage {
  private baseDir: string;
  private swarms = new Map<string, SwarmState>();
  private registeredSwarms = new Map<string, SwarmRegistration>();
  private ephemeralAgents = new Map<string, EphemeralAgent>();
  private proposals = new Map<string, Proposal>();
  private dirty = { swarms: false, registeredSwarms: false, ephemeralAgents: false, proposals: false };
  private flushTimer: ReturnType<typeof setTimeout> | null = null;
  private flushDebounceMs: number; private mutationCounter = 0; private batchSize: number; private logEnabled: boolean;

  constructor(baseDir?: string, flushDebounceMs = 5000, batchSize = 10, logEnabled = false) {
    this.baseDir = baseDir ?? path.join(process.cwd(), '.agentix', 'memory', 'state');
    this.flushDebounceMs = flushDebounceMs; this.batchSize = batchSize; this.logEnabled = logEnabled;
  }

  private log(message: string, data?: any): void {
    if (this.logEnabled) console.log(`[SwarmStateStorage] ${message}`, data ?? '');
  }

  async load(): Promise<void> {
    this.log('Loading swarm state from disk');
    try {
      await fs.mkdir(this.baseDir, { recursive: true });
      await this.loadFile('swarms.json', (d: any) => { this.swarms = new Map(Object.entries(d)); this.log('Loaded swarms', { count: this.swarms.size }); });
      await this.loadFile('registered-swarms.json', (d: any) => { this.registeredSwarms = new Map(Object.entries(d)); this.log('Loaded registered swarms', { count: this.registeredSwarms.size }); });
      await this.loadFile('ephemeral-agents.json', (d: any) => { this.ephemeralAgents = new Map(Object.entries(d)); this.log('Loaded ephemeral agents', { count: this.ephemeralAgents.size }); });
      await this.loadFile('proposals.json', (d: any) => { this.proposals = new Map(Object.entries(d)); this.log('Loaded proposals', { count: this.proposals.size }); });
      await this.cleanupExpired();
    } catch (error: any) { this.log('Error loading state', { error: error.message }); }
  }

  private async loadFile<T>(filename: string, callback: (data: Record<string, T>) => void): Promise<void> {
    try {
      const raw = await fs.readFile(path.join(this.baseDir, filename), 'utf-8');
      callback(JSON.parse(raw));
    } catch (error: any) { if (error.code !== 'ENOENT') this.log(`Error loading ${filename}`, { error: error.message }); }
  }

  private async cleanupExpired(): Promise<void> {
    const now = Date.now(); let removed = 0;
    for (const [id, swarm] of this.swarms.entries()) {
      if (swarm.timeout && now - new Date(swarm.createdAt).getTime() > swarm.timeout) {
        this.swarms.delete(id); this.dirty.swarms = true; removed++;
      }
    }
    for (const [id, agent] of this.ephemeralAgents.entries()) {
      if (agent.ttl && now - new Date(agent.spawnedAt).getTime() > agent.ttl) {
        this.ephemeralAgents.delete(id); this.dirty.ephemeralAgents = true; removed++;
      }
    }
    for (const [id, proposal] of this.proposals.entries()) {
      if (proposal.votingDeadline && now > new Date(proposal.votingDeadline).getTime()) {
        this.proposals.delete(id); this.dirty.proposals = true; removed++;
      }
    }
    if (removed > 0) { this.log('Cleaned up expired entries', { removed }); await this.flush(); }
  }

  private scheduleFlush(): void {
    this.mutationCounter++;
    if (this.mutationCounter >= this.batchSize) {
      this.log('Batch size reached, flushing immediately', { mutations: this.mutationCounter });
      this.flush().catch(() => {}); this.mutationCounter = 0; return;
    }
    if (this.flushTimer) return;
    this.flushTimer = setTimeout(() => { this.flush().catch(() => {}); this.flushTimer = null; }, this.flushDebounceMs);
  }

  private async flush(): Promise<void> {
    try {
      await fs.mkdir(this.baseDir, { recursive: true });
      if (this.dirty.swarms) { await this.saveFile('swarms.json', Object.fromEntries(this.swarms)); this.dirty.swarms = false; }
      if (this.dirty.registeredSwarms) { await this.saveFile('registered-swarms.json', Object.fromEntries(this.registeredSwarms)); this.dirty.registeredSwarms = false; }
      if (this.dirty.ephemeralAgents) { await this.saveFile('ephemeral-agents.json', Object.fromEntries(this.ephemeralAgents)); this.dirty.ephemeralAgents = false; }
      if (this.dirty.proposals) { await this.saveFile('proposals.json', Object.fromEntries(this.proposals)); this.dirty.proposals = false; }
      this.log('State flushed to disk', { mutations: this.mutationCounter }); this.mutationCounter = 0;
    } catch (error: any) { this.log('Error flushing state', { error: error.message }); }
  }

  private async saveFile<T>(filename: string, data: Record<string, T>): Promise<void> {
    await fs.writeFile(path.join(this.baseDir, filename), JSON.stringify(data, null, 2), 'utf-8');
  }

  async forceSave(): Promise<void> {
    if (this.flushTimer) { clearTimeout(this.flushTimer); this.flushTimer = null; }
    await this.flush();
  }

  getSwarm(id: string) { return this.swarms.get(id); }
  setSwarm(id: string, swarm: SwarmState) { this.swarms.set(id, swarm); this.dirty.swarms = true; this.scheduleFlush(); }
  deleteSwarm(id: string) { const d = this.swarms.delete(id); if (d) { this.dirty.swarms = true; this.scheduleFlush(); } return d; }
  getAllSwarms() { return Array.from(this.swarms.values()); }

  getRegisteredSwarm(id: string) { return this.registeredSwarms.get(id); }
  setRegisteredSwarm(id: string, swarm: SwarmRegistration) { this.registeredSwarms.set(id, swarm); this.dirty.registeredSwarms = true; this.scheduleFlush(); }
  deleteRegisteredSwarm(id: string) { const d = this.registeredSwarms.delete(id); if (d) { this.dirty.registeredSwarms = true; this.scheduleFlush(); } return d; }
  getAllRegisteredSwarms() { return Array.from(this.registeredSwarms.values()); }
  getRegisteredSwarmsCount() { return this.registeredSwarms.size; }

  getEphemeralAgent(id: string) { return this.ephemeralAgents.get(id); }
  setEphemeralAgent(id: string, agent: EphemeralAgent) { this.ephemeralAgents.set(id, agent); this.dirty.ephemeralAgents = true; this.scheduleFlush(); }
  deleteEphemeralAgent(id: string) { const d = this.ephemeralAgents.delete(id); if (d) { this.dirty.ephemeralAgents = true; this.scheduleFlush(); } return d; }
  getAllEphemeralAgents() { return Array.from(this.ephemeralAgents.values()); }
  getEphemeralAgentsCount() { return this.ephemeralAgents.size; }
  filterEphemeralAgents(predicate: (agent: EphemeralAgent) => boolean) { return this.getAllEphemeralAgents().filter(predicate); }

  getProposal(id: string) { return this.proposals.get(id); }
  setProposal(id: string, proposal: Proposal) { this.proposals.set(id, proposal); this.dirty.proposals = true; this.scheduleFlush(); }
  deleteProposal(id: string) { const d = this.proposals.delete(id); if (d) { this.dirty.proposals = true; this.scheduleFlush(); } return d; }
  getAllProposals() { return Array.from(this.proposals.values()); }

  async dispose() { if (this.flushTimer) { clearTimeout(this.flushTimer); this.flushTimer = null; } await this.forceSave(); }
  setLogging(enabled: boolean) { this.logEnabled = enabled; }
  getStats() { return { swarms: this.swarms.size, registeredSwarms: this.registeredSwarms.size, ephemeralAgents: this.ephemeralAgents.size, proposals: this.proposals.size }; }
}
