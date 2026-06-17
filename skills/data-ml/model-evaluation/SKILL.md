---
name: model-evaluation
description: ML model evaluation patterns for selecting metrics, validating performance, and comparing models rigorously.
domain: data-ml
subdomain: evaluation
origin: agentix
tags: [model-evaluation, metrics, validation, cross-validation, model-comparison, f1-score]
tools:
  - file_read
  - file_write
  - shell_exec
  - code_search
---

# ML Model Evaluation Patterns

## When to Activate

Activate when evaluating model performance, selecting metrics, comparing candidate models, or designing validation strategies. Applies to classification, regression, ranking, and generative model evaluation.

## Workflow

1. **Metric Selection** - Choose metrics aligned with business objectives and problem type. Prefer metrics that reflect real-world cost of errors.
2. **Cross-Validation** - Select cross-validation strategy (k-fold, stratified, time-series split, group-aware) based on data structure. Ensure no data leakage between folds.
3. **Confusion Analysis** - For classification tasks, examine confusion matrices, per-class precision/recall, and error distribution to understand failure modes.
4. **A/B Testing** - Design statistically sound online experiments with proper sample sizing, randomization, and guard-rail metrics before deploying model variants.
5. **Model Comparison** - Compare models using confidence intervals, statistical significance tests, and multi-metric scorecards rather than single-point estimates.

## Decision Matrix

| Problem Type | Primary Evaluation Metric |
|---|---|
| Binary classification (balanced) | F1 score, ROC-AUC |
| Binary classification (imbalanced) | Precision-Recall AUC, F-beta |
| Multi-class classification | Macro-averaged F1, Cohen's kappa |
| Regression | RMSE, MAE, R-squared |
| Ranking | NDCG, MAP, MRR |
| Generative / LLM | BLEU, ROUGE, LLM-as-judge, human eval |

## Examples

- Choosing PR-AUC over ROC-AUC for a fraud detection model where the positive class is 0.3% of the dataset.
- Implementing stratified k-fold cross-validation with group-aware splits to prevent patient-level leakage in a medical dataset.
- Building a model comparison scorecard that shows F1, latency, and model size side-by-side with confidence intervals.

## Anti-Patterns

- **Single metric evaluation** - Optimizing one metric in isolation hides trade-offs (e.g., high accuracy with terrible recall on the minority class).
- **Test set contamination** - Using test data during feature selection or hyperparameter tuning invalidates all performance estimates.
- **Ignoring class imbalance** - Reporting accuracy on a 95/5 split without examining per-class metrics gives a false sense of performance.
