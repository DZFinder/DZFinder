import type { SkillDomain, SkillDefinition, SkillMetadata } from "../types.ts";
import { loadAllSkills } from "./SkillLoader.ts";

export class SkillRegistry {
  private skills: Map<string, SkillDefinition> = new Map();
  private byDomain: Map<SkillDomain, SkillDefinition[]> = new Map();

  get size(): number {
    return this.skills.size;
  }

  static async fromDir(rootDir: string): Promise<SkillRegistry> {
    const registry = new SkillRegistry();
    const skills = await loadAllSkills(rootDir);
    for (const skill of skills) {
      registry.register(skill);
    }
    return registry;
  }

  register(skill: SkillDefinition): void {
    this.skills.set(skill.name, skill);
    const list = this.byDomain.get(skill.domain) ?? [];
    list.push(skill);
    this.byDomain.set(skill.domain, list);
  }

  get(name: string): SkillDefinition | undefined {
    return this.skills.get(name);
  }

  getByDomain(domain: SkillDomain): SkillDefinition[] {
    return this.byDomain.get(domain) ?? [];
  }

  list(): SkillDefinition[] {
    return Array.from(this.skills.values());
  }

  search(query: string): SkillDefinition[] {
    const q = query.toLowerCase();
    return this.list().filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q) ||
        (s.tags ?? []).some((t) => t.toLowerCase().includes(q))
    );
  }

  matchTags(userMessage: string): SkillDefinition[] {
    const lower = userMessage.toLowerCase();
    return this.list().filter((s) =>
      (s.tags ?? []).some((t) => lower.includes(t.toLowerCase()))
    );
  }

  toMetadata(skill: SkillDefinition): SkillMetadata {
    return {
      name: skill.name,
      description: skill.description,
      domain: skill.domain,
      subdomain: skill.subdomain,
      tags: skill.tags,
      origin: skill.origin,
      tools: skill.tools,
      allowedTools: skill.allowedTools,
      location: skill.location,
    };
  }

  listMetadata(): SkillMetadata[] {
    return this.list().map((s) => this.toMetadata(s));
  }

  getByDomainMetadata(domain: SkillDomain): SkillMetadata[] {
    return this.getByDomain(domain).map((s) => this.toMetadata(s));
  }

  matchTagsMetadata(userMessage: string): SkillMetadata[] {
    return this.matchTags(userMessage).map((s) => this.toMetadata(s));
  }

  searchMetadata(query: string): SkillMetadata[] {
    return this.search(query).map((s) => this.toMetadata(s));
  }

  getDomains(): SkillDomain[] {
    return Array.from(this.byDomain.keys());
  }

  toA2ASkills(): import("@agentix/a2a").AgentSkill[] {
    return this.list().map((s) => ({
      id: s.name,
      name: s.name,
      description: s.description,
      tags: [s.domain, ...(s.tags ?? [])],
    }));
  }
}
