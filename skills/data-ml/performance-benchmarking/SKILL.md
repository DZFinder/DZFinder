---
name: Performance Benchmarking
description: Measure, profile, and optimize code and model performance
domain: data-ml
subdomain: benchmarking
tags: [performance-benchmarking, profiling, optimization, load-testing, metrics, regression-detection]
version: 1.0.0
---

# Performance Benchmarking

Measure and optimize code execution time, memory usage, and throughput.

## Metrics

### Time Metrics
- Execution time
- Latency (p50, p95, p99)
- Throughput (ops/sec)

### Resource Metrics
- CPU usage
- Memory consumption
- GPU utilization
- Disk I/O

### Model Metrics
- Inference time
- Batch processing speed
- Model size
- FLOPS

## Benchmarking Tools

### Python
```python
import time
import cProfile

# Simple timing
start = time.perf_counter()
result = expensive_function()
elapsed = time.perf_counter() - start

# Profiling
cProfile.run('expensive_function()')
```

### JavaScript
```javascript
console.time('operation');
await expensiveOperation();
console.timeEnd('operation');

// Performance API
const t0 = performance.now();
await operation();
const t1 = performance.now();
console.log(`${t1 - t0}ms`);
```

## Optimization Strategies

### Code Level
- Algorithm optimization
- Caching
- Lazy evaluation
- Vectorization

### System Level
- Parallel processing
- Asynchronous I/O
- Connection pooling
- Load balancing

### Model Level
- Quantization
- Pruning
- Knowledge distillation
- Batch inference

## Best Practices
- Measure before optimizing
- Use production-like data
- Run multiple iterations
- Isolate variables
- Document baselines
- Monitor regressions
