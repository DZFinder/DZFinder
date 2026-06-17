export { MemoryStorage } from "./MemoryStorage.ts";
export { MemoryManager } from "./MemoryManager.ts";
export { MemoryMiddleware } from "./MemoryMiddleware.ts";
export { MemoryPersistence } from "./MemoryPersistence.ts";
export { ContinuousLearning } from "./ContinuousLearning.ts";
export { DreamScheduler } from "./DreamScheduler.ts";
export { SessionSearch } from "./SessionSearch.ts";
export { DeltaStatePersistence } from "./DeltaStatePersistence.ts";
export type {
  DeltaEntry,
  SnapshotEntry,
  DeltaPersistenceConfig,
} from "./DeltaStatePersistence.ts";
export type {
  UnifiedMemory,
  UserMemory,
  HistoryMemory,
  FactRecord,
  SessionState,
  PatternRecord,
  InteractionRecord,
  DecisionRecord,
  TaskRecord,
  AgentRecord,
} from "./MemoryStructure.ts";
export { createEmptyMemory, hashContent } from "./MemoryStructure.ts";
export type {
  LearningConfig,
  SkillSuggestion,
  LearningStats,
} from "./ContinuousLearning.ts";
export type { SessionSearchResult, SearchMatch } from "./SessionSearch.ts";
