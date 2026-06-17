---
name: feature-engineering
description: Feature engineering patterns for creating, selecting, and managing features in ML pipelines with drift detection.
domain: data-ml
subdomain: features
origin: agentix
tags: [feature-engineering, feature-selection, feature-extraction, drift-detection, feature-store, pipeline-features]
tools:
  - file_read
  - file_write
  - shell_exec
  - code_search
---

# Feature Engineering Patterns

## When to Activate

Activate when designing features, building transformation pipelines, selecting features, managing feature stores, or detecting feature drift. Applies to tabular, time-series, and text feature engineering.

## Workflow

1. **Feature Types** - Classify features as numeric, categorical, temporal, text, or derived. Choose encoding and transformation strategies per type.
2. **Transformation Pipelines** - Build reproducible transformation pipelines with fitted parameters saved as artifacts. Ensure train-serve parity by applying identical transforms at inference time.
3. **Feature Selection Methods** - Apply selection methods appropriate to data scale: filter methods (correlation, mutual information), wrapper methods (recursive elimination), or embedded methods (regularization). Validate selection stability across folds.
4. **Feature Store Patterns** - Centralize feature definitions in a feature store with point-in-time correctness. Use offline stores for training and online stores for low-latency serving.
5. **Feature Drift Detection** - Monitor feature distributions over time using statistical tests (KS, PSI, chi-squared). Alert when drift exceeds thresholds and trigger retraining pipelines.

## Decision Matrix

| Data Type | Feature Strategy |
|---|---|
| Numeric (low cardinality) | Binning, scaling, interaction terms |
| Numeric (high cardinality) | Target encoding with regularization, quantile transforms |
| Categorical (low cardinality) | One-hot encoding |
| Categorical (high cardinality) | Hash encoding, embedding, target encoding |
| Temporal | Cyclical encoding, lag features, rolling aggregates |
| Text | TF-IDF, embedding vectors, n-gram statistics |

## Examples

- Building a temporal feature pipeline that computes 7-day and 30-day rolling aggregates with point-in-time correctness to prevent lookahead bias.
- Applying mutual information-based feature selection with stability analysis across 5 folds to identify robust features.
- Implementing PSI-based drift monitoring on production features with weekly snapshots and automated retraining triggers.

## Anti-Patterns

- **Leakage** - Using target-derived features or future information in training features invalidates model evaluation and fails silently in production.
- **Over-engineering** - Creating hundreds of features without selection increases overfitting risk and serving latency with diminishing returns.
- **No feature versioning** - Modifying feature definitions without versioning makes reproduction impossible and breaks training-serve parity.
