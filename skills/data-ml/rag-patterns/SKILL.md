---
name: rag-patterns
description: Retrieval-Augmented Generation patterns for building knowledge-grounded generation systems with citations.
domain: data-ml
subdomain: retrieval
origin: agentix
tags: [rag, retrieval-augmented-generation, vector-search, embeddings, knowledge-grounding, citations]
tools:
  - file_read
  - file_write
  - shell_exec
  - code_search
---

# Retrieval-Augmented Generation Patterns

## When to Activate

Activate when building or optimizing systems that retrieve relevant knowledge and condition generation on retrieved context. Applies to question answering, document-grounded chat, and knowledge-augmented completion.

## Workflow

1. **Chunking Strategies** - Select chunking approach (fixed-size, sentence-based, semantic, recursive) based on document structure. Set overlap windows to preserve context at boundaries.
2. **Embedding Selection** - Choose embedding model based on domain, language, and dimensionality constraints. Evaluate retrieval quality with recall@k before committing.
3. **Retrieval Methods** - Implement retrieval with hybrid search (dense + sparse), query expansion, and metadata filtering. Configure top-k and similarity thresholds.
4. **Reranking** - Apply a cross-encoder or learned reranker to retrieved candidates. Reranking corrects for embedding approximation and improves precision at low k.
5. **Response Generation with Citations** - Generate responses conditioned on retrieved context. Require source attribution for every factual claim. Implement attribution verification.

## Decision Matrix

| Knowledge Type | RAG Strategy |
|---|---|
| Structured / tabular | Text-to-SQL + natural language summary |
| Semi-structured (markdown, HTML) | Semantic chunking with header-aware splits |
| Long-form documents | Hierarchical retrieval (summary then detail) |
| Frequently updated | Real-time indexing with incremental embed |
| Multi-modal (images + text) | Multi-modal embedding with cross-attention fusion |

## Examples

- Implementing recursive character chunking with 200-token overlap on technical documentation, then reranking with a cross-encoder before generation.
- Building a hybrid retrieval system combining BM25 sparse scores with dense vector similarity, weighted by query type.
- Adding citation spans to generated responses by mapping output tokens back to retrieved chunk source IDs.

## Anti-Patterns

- **Naive chunking** - Splitting on arbitrary character counts without respecting document structure destroys semantic coherence within chunks.
- **No reranking** - Skipping reranking saves latency but dramatically reduces precision, especially with large top-k values.
- **Ignoring retrieval quality** - Measuring only end-to-end answer quality without tracking retrieval recall makes it impossible to diagnose whether failures are retrieval or generation.
