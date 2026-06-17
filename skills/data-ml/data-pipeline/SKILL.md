---
name: data-pipeline
description: Data pipeline design and ETL patterns for building robust, observable data flows from source to sink.
domain: data-ml
subdomain: pipeline
origin: agentix
tags: [data-pipeline, etl, data-processing, data-flow, extraction, transformation]
tools:
  - file_read
  - file_write
  - shell_exec
  - code_search
---

# Data Pipeline Design and ETL Patterns

## When to Activate

Activate when designing, building, or debugging data pipelines and ETL workflows. Applies to batch and streaming contexts where data must be extracted from sources, transformed through processing layers, validated for integrity, and loaded into target sinks.

## Workflow

1. **Source Extraction** - Identify source systems, connector types, and extraction modes (full, incremental, CDC). Document schema, rate limits, and authentication.
2. **Transformation Layers** - Design transformation stages as discrete, composable units. Separate business logic from formatting. Prefer idempotent transformations.
3. **Validation Gates** - Insert validation checkpoints between stages. Validate schema conformance, null ratios, range bounds, referential integrity, and row counts.
4. **Sink Configuration** - Configure target sinks with appropriate write modes (upsert, append, overwrite), partitioning, and compaction strategies.
5. **Pipeline Monitoring** - Instrument with metrics for throughput, latency, error rates, and data quality scores. Emit alerts on anomaly detection.

## Decision Matrix

| Data Volume | Pipeline Strategy |
|---|---|
| < 1 GB / day | Simple batch with inline transforms |
| 1 GB - 100 GB / day | Partitioned batch with staged transforms |
| 100 GB - 1 TB / day | Distributed processing with incremental loads |
| > 1 TB / day | Streaming-first architecture with micro-batch fallback |

## Examples

- Building an incremental ETL pipeline from a relational database to a columnar data lake with schema evolution handling.
- Designing a validation gate that checks row-count parity and null-ratio thresholds before allowing a load stage to proceed.
- Implementing retry logic with exponential backoff for a pipeline stage that calls an external API.

## Anti-Patterns

- **No data validation** - Loading data without schema or quality checks leads to silent corruption downstream.
- **Monolithic pipelines** - A single transform stage that does everything makes debugging impossible and prevents partial re-execution.
- **No retry logic** - Transient failures in extraction or loading cause full pipeline failures when simple retries would suffice.
