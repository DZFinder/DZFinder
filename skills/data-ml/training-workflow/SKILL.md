---
name: training-workflow
description: ML training workflow management for experiment tracking, hyperparameter optimization, and distributed training.
domain: data-ml
subdomain: workflow
origin: agentix
tags: [training-workflow, experiment-tracking, hyperparameter-optimization, distributed-training, mlflow, model-training]
tools:
  - file_read
  - file_write
  - shell_exec
  - code_search
---

# ML Training Workflow Management

## When to Activate

Activate when setting up training workflows, running experiments, tuning hyperparameters, configuring distributed training, or managing training infrastructure. Applies to any iterative model training process.

## Workflow

1. **Experiment Tracking** - Log all experiment metadata: hyperparameters, dataset versions, code commits, metrics, and artifacts. Use structured tracking to enable reproducibility and comparison.
2. **Hyperparameter Optimization** - Select search strategy (grid, random, Bayesian, evolutionary) based on search space size and budget. Use early stopping and pruning to reduce wasted compute.
3. **Distributed Training** - Configure data parallelism, model parallelism, or pipeline parallelism based on model size and cluster topology. Handle gradient synchronization, learning rate scaling, and fault tolerance.
4. **Checkpoint Management** - Save checkpoints at regular intervals and on validation improvement. Implement checkpoint versioning, cleanup policies, and resume-from-checkpoint logic.
5. **Training Monitoring** - Track loss curves, gradient norms, learning rates, and resource utilization in real time. Alert on training instabilities (loss spikes, gradient explosion, GPU OOM).

## Decision Matrix

| Model Size | Training Strategy |
|---|---|
| < 1M parameters | Single-GPU with Bayesian optimization |
| 1M - 100M parameters | Single-GPU or multi-GPU data parallel with mixed precision |
| 100M - 1B parameters | Multi-GPU data parallel with gradient accumulation and checkpointing |
| > 1B parameters | Model parallelism or pipeline parallelism with ZeRO optimization |

## Examples

- Setting up a Bayesian hyperparameter search with early pruning that evaluates 200 configurations using only 40 full training runs worth of compute.
- Configuring distributed data-parallel training with gradient accumulation and dynamic batch scaling across 8 GPUs.
- Implementing a checkpoint manager that keeps the best 3 validation checkpoints and cleans up older ones after each run.

## Anti-Patterns

- **No experiment tracking** - Running experiments without logging hyperparameters and metrics makes it impossible to reproduce or build on prior results.
- **Manual hyperparameter search** - Manually tweaking hyperparameters without a structured search wastes compute and introduces confirmation bias.
- **No checkpointing** - Training for hours without checkpoints means a single hardware failure or OOM restarts the entire run.
