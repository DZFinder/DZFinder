---
name: Memory Management
description: Agent memory systems including short-term, long-term, and vector storage
domain: orchestration
subdomain: memory
tags: [memory-management, short-term-memory, long-term-memory, vector-storage, context-retrieval, knowledge-graph]
version: 1.0.0
---

# Memory Management

Manage agent memory across short-term context, long-term storage, and vector databases.

## Memory Types

### Short-Term Memory
- Current conversation context
- Recent tool outputs
- Working state
- Limited by token window

### Long-Term Memory
- Persistent key-value storage
- User preferences
- Historical interactions
- Database-backed

### Vector Memory
- Semantic search
- Embeddings storage
- RAG (Retrieval Augmented Generation)
- Similarity-based retrieval

## Implementation Patterns

### Context Window Management
```typescript
const context = {
  system: systemPrompt,
  history: messages.slice(-10), // Keep last 10
  currentTask: task
};
```

### Vector Storage
```typescript
// Store
await vectorDB.upsert({
  id: conversationId,
  embedding: await embed(text),
  metadata: { timestamp, userId }
});

// Retrieve
const relevant = await vectorDB.query({
  embedding: await embed(query),
  topK: 5
});
```

### Hierarchical Memory
- Session memory (ephemeral)
- User memory (persistent)
- Global knowledge (shared)

## Best Practices
- Prune old context regularly
- Index frequently accessed data
- Use semantic search for retrieval
- Cache embeddings
- Implement memory budget limits
